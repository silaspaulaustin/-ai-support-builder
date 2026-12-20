/**
 * Knowledge base (M3.4) against the REAL database and file storage: who can
 * read and change sources, private files, background reading, and limits.
 * Cleanup deletes everything created, even if a test fails.
 */
import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FILE_TYPES } from "@/lib/knowledge/limits";
import {
  BUCKET,
  processSource,
  processUnfinishedSources,
} from "@/lib/knowledge/process";
import type { Database } from "@/lib/supabase/database.types";

import { makeDocx } from "../helpers/documents";
import { loadIntegrationEnv } from "./helpers/env";

const env = loadIntegrationEnv();

const noSession = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
} as const;

const PERMISSION_DENIED = "42501";
const NOT_FOUND = "P0002";
const CHECK_VIOLATION = "23514";

type Client = SupabaseClient<Database>;

describe.skipIf(!env)("knowledge (live Supabase)", () => {
  // Nothing in this body may touch `env`: Vitest runs it even when skipped.
  let admin: Client;
  let anon: Client;
  const runId = randomUUID().slice(0, 8);
  const password = `T3st-${randomUUID()}`;
  const userIds: string[] = [];
  const orgIds: string[] = [];

  let owner: { client: Client; userId: string; orgId: string };
  let outsider: { client: Client; userId: string; orgId: string };
  let viewer: { client: Client; userId: string };
  let faqId: string;

  const connect = (key: string) =>
    createClient<Database>(env!.NEXT_PUBLIC_SUPABASE_URL, key, noSession);

  async function signedInUser(label: string) {
    const email = `knowledge-${label}-${runId}@example.com`;
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    userIds.push(created.data.user.id);
    const client = connect(env!.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    return { client, userId: created.data.user.id };
  }

  async function withOrg(label: string) {
    const user = await signedInUser(label);
    const { data, error } = await user.client.rpc("create_organization", {
      org_name: `Knowledge ${label} ${runId}`,
    });
    if (error) throw error;
    orgIds.push(data);
    return { ...user, orgId: data };
  }

  const addFaq = (client: Client, org: string, title = "Open Sundays?") =>
    client.rpc("create_knowledge_source", {
      org,
      source_type: "faq",
      source_title: title,
      source_content: "No.",
    });

  const addFile = (mime: string = FILE_TYPES.docx, size = 100) =>
    owner.client.rpc("create_knowledge_source", {
      org: owner.orgId,
      source_type: "file",
      source_title: "prices.docx",
      file_mime_type: mime,
      file_size_bytes: size,
    });

  async function readSource(id: string) {
    const { data, error } = await admin
      .from("knowledge_sources")
      .select("*")
      .eq("id", id)
      .single();
    if (error) throw error;
    return data;
  }

  beforeAll(async () => {
    if (!env) throw new Error("Unreachable: suite is skipped without env");
    admin = connect(env.SUPABASE_SECRET_KEY);
    anon = connect(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    [owner, outsider, viewer] = await Promise.all([
      withOrg("owner"),
      withOrg("outsider"),
      signedInUser("viewer"),
    ]);
    const { error } = await admin.from("memberships").insert({
      org_id: owner.orgId,
      user_id: viewer.userId,
      role: "viewer",
    });
    if (error) throw error;
  }, 60_000);

  afterAll(async () => {
    const bucket = admin.storage.from(BUCKET);
    for (const orgId of orgIds) {
      const { data, error } = await bucket.list(orgId);
      if (error) throw error;
      if (data.length > 0) {
        const removed = await bucket.remove(
          data.map((file) => `${orgId}/${file.name}`),
        );
        if (removed.error) throw removed.error;
      }
    }
    if (orgIds.length > 0) {
      const { error } = await admin
        .from("organizations")
        .delete()
        .in("id", orgIds);
      if (error) throw error;
    }
    for (const id of userIds) {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
    }
  }, 60_000);

  it("the owner adds a question and answer, ready at once", async () => {
    const { data, error } = await addFaq(owner.client, owner.orgId);
    expect(error).toBeNull();
    faqId = data!;
    expect(await readSource(faqId)).toMatchObject({
      org_id: owner.orgId,
      status: "ready",
      content: "No.",
    });
  });

  it("outsiders, viewers and signed-out visitors can't add anything", async () => {
    for (const client of [outsider.client, viewer.client, anon]) {
      const { error } = await addFaq(client, owner.orgId);
      expect(error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it("only members can read sources", async () => {
    const read = (client: Client) =>
      client.from("knowledge_sources").select("id");
    expect((await read(viewer.client)).data).toEqual([{ id: faqId }]);
    expect((await read(outsider.client)).data).toEqual([]);
    expect((await read(anon)).error?.code).toBe(PERMISSION_DENIED);
  });

  it("outsiders and viewers can't edit, queue or delete", async () => {
    for (const { client } of [outsider, viewer]) {
      const results = await Promise.all([
        client.rpc("update_knowledge_text", {
          source: faqId,
          source_title: "Hacked",
          source_content: "Yes",
        }),
        client.rpc("queue_knowledge_source", { source: faqId }),
        client.rpc("delete_knowledge_source", { source: faqId }),
      ]);
      for (const { error } of results) expect(error?.code).toBe(NOT_FOUND);
    }
    expect((await readSource(faqId)).title).toBe("Open Sundays?");
  });

  it("even the owner can't write to the table or claim work directly", async () => {
    const table = () => owner.client.from("knowledge_sources");
    const results = await Promise.all([
      table().update({ content: "x" }).eq("id", faqId),
      table().delete().eq("id", faqId),
      owner.client.rpc("claim_knowledge_source", { source: faqId }),
    ]);
    for (const { error } of results) {
      expect(error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it("the owner can edit an answer", async () => {
    const { error } = await owner.client.rpc("update_knowledge_text", {
      source: faqId,
      source_title: "Open Sundays?",
      source_content: "Yes, 10 to 4.",
    });
    expect(error).toBeNull();
    expect((await readSource(faqId)).content).toBe("Yes, 10 to 4.");
  });

  it("a file is uploaded privately, read, and deleted for good", async () => {
    const { data: id, error } = await addFile();
    expect(error).toBeNull();
    const { storage_path: path, status } = await readSource(id!);
    expect(status).toBe("uploading");
    expect(path).toBe(`${owner.orgId}/${id}`);

    const signed = await admin.storage
      .from(BUCKET)
      .createSignedUploadUrl(path!);
    if (signed.error) throw signed.error;
    const upload = (type: string) =>
      owner.client.storage.from(BUCKET).uploadToSignedUrl(
        path!,
        signed.data.token,
        new File(
          [
            new Uint8Array(
              makeDocx("<w:p><w:r><w:t>Cut $30</w:t></w:r></w:p>"),
            ),
          ],
          "f",
          {
            type,
          },
        ),
      );
    // Storage itself refuses other file types.
    expect((await upload("text/html")).error).not.toBeNull();
    expect((await upload(FILE_TYPES.docx)).error).toBeNull();

    // Not even the owner can reach the file directly.
    for (const client of [owner.client, outsider.client, anon]) {
      const bucket = client.storage.from(BUCKET);
      expect((await bucket.download(path!)).error).not.toBeNull();
      expect((await bucket.list(owner.orgId)).data ?? []).toEqual([]);
      expect(
        (await bucket.upload(`${owner.orgId}/extra`, new Blob(["x"]))).error,
      ).not.toBeNull();
    }
    const publicUrl = admin.storage.from(BUCKET).getPublicUrl(path!);
    expect((await fetch(publicUrl.data.publicUrl)).ok).toBe(false);

    // Nothing is read until the owner's browser reports it has finished.
    await processSource(id!);
    expect((await readSource(id!)).status).toBe("uploading");
    await owner.client.rpc("queue_knowledge_source", { source: id! });
    await processSource(id!);
    expect(await readSource(id!)).toMatchObject({
      status: "ready",
      content: "Cut $30",
      error_message: null,
    });

    const deleted = await owner.client.rpc("delete_knowledge_source", {
      source: id!,
    });
    expect(deleted.error).toBeNull();
    const gone = await admin
      .from("knowledge_sources")
      .select("id")
      .eq("id", id!);
    expect(gone.data).toEqual([]);
  }, 30_000);

  it("a missing file and a private web address fail with a clear reason", async () => {
    const file = await addFile();
    await owner.client.rpc("queue_knowledge_source", { source: file.data! });
    const page = await owner.client.rpc("create_knowledge_source", {
      org: owner.orgId,
      source_type: "url",
      source_title: "internal",
      // Skips the app's form check, as an attacker could.
      source_url: "http://169.254.169.254/latest/meta-data",
    });
    await Promise.all([processSource(file.data!), processSource(page.data!)]);
    expect(await readSource(file.data!)).toMatchObject({
      status: "failed",
      error_message: expect.stringContaining("couldn't be found"),
    });
    expect(await readSource(page.data!)).toMatchObject({
      status: "failed",
      content: null,
      error_message: expect.stringContaining("isn't a public web page"),
    });
  }, 30_000);

  it("only one worker gets a source, and stuck work is retried, then given up", async () => {
    const { data: id } = await addFile();
    await owner.client.rpc("queue_knowledge_source", { source: id! });
    const claim = () => admin.rpc("claim_knowledge_source", { source: id! });
    const claims = await Promise.all(Array.from({ length: 5 }, claim));
    expect(claims.flatMap((c) => c.data ?? [])).toHaveLength(1);

    const longAgo = new Date(Date.now() - 10 * 60_000).toISOString();
    const makeStuck = () =>
      admin
        .from("knowledge_sources")
        .update({ claimed_at: longAgo })
        .eq("id", id!);
    for (const attempt of [2, 3]) {
      await makeStuck();
      expect((await claim()).data?.[0]?.attempts).toBe(attempt);
    }
    await makeStuck();
    expect((await claim()).data).toEqual([]);

    await processUnfinishedSources();
    expect((await readSource(id!)).status).toBe("failed");
  }, 30_000);

  it("the database refuses other file types, big files and odd addresses", async () => {
    const results = await Promise.all([
      addFile("text/html"),
      addFile(FILE_TYPES.pdf, 10 * 1024 * 1024 + 1),
      owner.client.rpc("create_knowledge_source", {
        org: owner.orgId,
        source_type: "url",
        source_title: "x",
        source_url: "file:///etc/passwd",
      }),
    ]);
    for (const { error } of results) {
      expect(error?.code).toBe(CHECK_VIOLATION);
    }
  });

  it("limits a business to 25 files and 200 items, even at the same time", async () => {
    const fill = (count: number, type: "file" | "faq") =>
      admin.from("knowledge_sources").insert(
        Array.from({ length: count }, (_, i) =>
          type === "faq"
            ? {
                org_id: outsider.orgId,
                type,
                title: `Q${i}`,
                content: "A",
                status: "ready",
              }
            : {
                org_id: outsider.orgId,
                type,
                title: `F${i}`,
                status: "uploading",
                storage_path: `${outsider.orgId}/fill-${i}`,
                mime_type: FILE_TYPES.txt,
                size_bytes: 1,
              },
        ),
      );
    expect((await fill(23, "file")).error).toBeNull();
    const files = await Promise.all(
      Array.from({ length: 4 }, () =>
        outsider.client.rpc("create_knowledge_source", {
          org: outsider.orgId,
          source_type: "file",
          source_title: "f.txt",
          file_mime_type: FILE_TYPES.txt,
          file_size_bytes: 1,
        }),
      ),
    );
    expect(files.filter((f) => !f.error)).toHaveLength(2);
    expect(files.find((f) => f.error)?.error?.message).toBe(
      "File limit reached",
    );

    expect((await fill(173, "faq")).error).toBeNull();
    const faqs = await Promise.all(
      Array.from({ length: 4 }, () => addFaq(outsider.client, outsider.orgId)),
    );
    expect(faqs.filter((f) => !f.error)).toHaveLength(2);
    expect(faqs.find((f) => f.error)?.error?.message).toBe(
      "Knowledge limit reached",
    );
  }, 30_000);
});
