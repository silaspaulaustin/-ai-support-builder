/**
 * Agents (M3.3) against the REAL database, as real signed-in users: create,
 * publish, versions, archive, the 10-agent cap, and isolation between
 * businesses. Cleanup deletes everything created, even if a test fails.
 */
import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { TEMPLATE_KEYS, TEMPLATES } from "@/lib/agents/templates";
import { INDUSTRIES } from "@/lib/org/validation";
import type { Database } from "@/lib/supabase/database.types";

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
const config = TEMPLATES.home_services.config("Test Co");

describe.skipIf(!env)("agents (live Supabase)", () => {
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
  let agentId: string;

  async function signedInUser(label: string) {
    const email = `agents-${label}-${runId}@example.com`;
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    userIds.push(created.data.user.id);
    const client = createClient<Database>(
      env!.NEXT_PUBLIC_SUPABASE_URL,
      env!.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      noSession,
    );
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    return { client, userId: created.data.user.id };
  }

  async function withOrg(label: string) {
    const user = await signedInUser(label);
    const { data, error } = await user.client.rpc("create_organization", {
      org_name: `Agents ${label} ${runId}`,
    });
    if (error) throw error;
    orgIds.push(data);
    return { ...user, orgId: data };
  }

  const create = (client: Client, org: string, name = "Helper") =>
    client.rpc("create_agent", {
      org,
      agent_name: name,
      agent_use_case: "home_services",
      agent_config: config,
    });

  async function readAgent() {
    const { data, error } = await admin
      .from("agents")
      .select("*")
      .eq("id", agentId)
      .single();
    if (error) throw error;
    return data;
  }

  beforeAll(async () => {
    if (!env) throw new Error("Unreachable: suite is skipped without env");
    admin = createClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.SUPABASE_SECRET_KEY,
      noSession,
    );
    anon = createClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      noSession,
    );
    owner = await withOrg("owner");
    outsider = await withOrg("outsider");
    viewer = await signedInUser("viewer");
    const { error } = await admin.from("memberships").insert({
      org_id: owner.orgId,
      user_id: viewer.userId,
      role: "viewer",
    });
    if (error) throw error;
  }, 60_000);

  afterAll(async () => {
    if (orgIds.length > 0) {
      // Cascades to memberships, agents and versions.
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
    const leftover = await admin
      .from("agents")
      .select("id")
      .in("org_id", orgIds);
    expect(leftover.data).toEqual([]);
  }, 60_000);

  it("the owner creates a draft with a random public key", async () => {
    const { data, error } = await create(owner.client, owner.orgId);
    expect(error).toBeNull();
    agentId = data!;
    const agent = await readAgent();
    expect(agent).toMatchObject({
      org_id: owner.orgId,
      status: "draft",
      published_version_id: null,
      config,
    });
    expect(agent.public_key).toMatch(/^agt_[0-9a-f]{32}$/);
  });

  it("outsiders, viewers and signed-out visitors can't create agents", async () => {
    for (const client of [outsider.client, viewer.client, anon]) {
      const { error } = await create(client, owner.orgId);
      expect(error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it("an agent can't be turned on before it is published", async () => {
    const { error } = await owner.client.rpc("set_agent_active", {
      agent: agentId,
      active: true,
    });
    expect(error?.message).toBe("Agent was never published");
  });

  it("publishing snapshots the draft; later edits don't change it", async () => {
    const first = await owner.client.rpc("publish_agent", { agent: agentId });
    expect(first.data).toBe(1);

    const edited = { ...config, greeting: "Edited greeting" };
    const update = await owner.client
      .from("agents")
      .update({ config: edited })
      .eq("id", agentId)
      .select("id");
    expect(update.data).toHaveLength(1);

    const { data: versions } = await owner.client
      .from("agent_versions")
      .select("version, config, published_by")
      .eq("agent_id", agentId);
    expect(versions).toEqual([
      { version: 1, config, published_by: owner.userId },
    ]);

    const second = await owner.client.rpc("publish_agent", { agent: agentId });
    expect(second.data).toBe(2);
  });

  it("publishing again without changes doesn't add a version", async () => {
    const { data } = await owner.client.rpc("publish_agent", {
      agent: agentId,
    });
    expect(data).toBe(2);
  });

  it("the owner can turn the agent off and on", async () => {
    await owner.client.rpc("set_agent_active", {
      agent: agentId,
      active: false,
    });
    expect((await readAgent()).status).toBe("inactive");
    await owner.client.rpc("set_agent_active", {
      agent: agentId,
      active: true,
    });
    expect((await readAgent()).status).toBe("published");
  });

  it("another business can't see, edit, publish, turn off or archive it", async () => {
    const before = await readAgent();
    const agents = await outsider.client.from("agents").select("id");
    const versions = await outsider.client.from("agent_versions").select("id");
    expect(agents.data).toEqual([]);
    expect(versions.data).toEqual([]);

    const update = await outsider.client
      .from("agents")
      .update({ name: "Hacked" })
      .eq("id", agentId)
      .select("id");
    expect(update.data).toEqual([]);

    const calls = await Promise.all([
      outsider.client.rpc("publish_agent", { agent: agentId }),
      outsider.client.rpc("set_agent_active", {
        agent: agentId,
        active: false,
      }),
      outsider.client.rpc("set_agent_archived", {
        agent: agentId,
        archived: true,
      }),
    ]);
    for (const { error } of calls) expect(error?.code).toBe(NOT_FOUND);
    expect(await readAgent()).toEqual(before);
  });

  it("a viewer in the same business can read but not change it", async () => {
    const read = await viewer.client
      .from("agents")
      .select("id")
      .eq("id", agentId);
    expect(read.data).toHaveLength(1);
    const update = await viewer.client
      .from("agents")
      .update({ name: "Nope" })
      .eq("id", agentId)
      .select("id");
    expect(update.data).toEqual([]);
    const publish = await viewer.client.rpc("publish_agent", {
      agent: agentId,
    });
    expect(publish.error?.code).toBe(NOT_FOUND);
  });

  it("even the owner can't bypass the publish and archive functions", async () => {
    const agents = owner.client.from("agents");
    const versions = owner.client.from("agent_versions");
    const attempts = await Promise.all([
      agents.update({ status: "inactive" }).eq("id", agentId),
      agents.update({ public_key: "agt_x" }).eq("id", agentId),
      agents.update({ org_id: outsider.orgId }).eq("id", agentId),
      agents.delete().eq("id", agentId),
      versions.update({ name: "Rewritten" }).eq("agent_id", agentId),
      versions.delete().eq("agent_id", agentId),
    ]);
    for (const { error } of attempts) {
      expect(error?.code).toBe(PERMISSION_DENIED);
    }
  });

  it("signed-out visitors can't read agents or versions", async () => {
    const agents = await anon.from("agents").select("id");
    const versions = await anon.from("agent_versions").select("id");
    expect(agents.error?.code).toBe(PERMISSION_DENIED);
    expect(versions.error?.code).toBe(PERMISSION_DENIED);
  });

  it("the database accepts the app's industries and templates, and no others", async () => {
    const setIndustry = (industry: string) =>
      admin.from("organizations").update({ industry }).eq("id", owner.orgId);
    const setTemplate = (use_case: string) =>
      admin.from("agents").update({ use_case }).eq("id", agentId);

    const accepted = await Promise.all([
      ...INDUSTRIES.map(({ value }) => setIndustry(value)),
      ...TEMPLATE_KEYS.map(setTemplate),
    ]);
    expect(accepted.map((r) => r.error)).toEqual(accepted.map(() => null));
    expect((await setIndustry("casino")).error?.code).toBe(CHECK_VIOLATION);
    expect((await setTemplate("casino")).error?.code).toBe(CHECK_VIOLATION);
  }, 30_000);

  it("the database rejects oversized settings", async () => {
    const { error } = await owner.client
      .from("agents")
      .update({ config: { big: "x".repeat(33_000) } })
      .eq("id", agentId);
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("archiving turns it off, locks it, and can be undone", async () => {
    const archive = await owner.client.rpc("set_agent_archived", {
      agent: agentId,
      archived: true,
    });
    expect(archive.error).toBeNull();
    expect(await readAgent()).toMatchObject({ status: "inactive" });
    expect((await readAgent()).archived_at).not.toBeNull();

    const edit = await owner.client
      .from("agents")
      .update({ name: "Edited while archived" })
      .eq("id", agentId)
      .select("id");
    expect(edit.data).toEqual([]);
    const publish = await owner.client.rpc("publish_agent", { agent: agentId });
    expect(publish.error?.code).toBe(NOT_FOUND);

    await owner.client.rpc("set_agent_archived", {
      agent: agentId,
      archived: false,
    });
    expect(await readAgent()).toMatchObject({
      status: "inactive",
      archived_at: null,
    });
  });

  it("caps a business at 10 agents, even with simultaneous requests", async () => {
    // One exists; 12 at once must leave exactly 10.
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        create(owner.client, owner.orgId, `Bulk ${i}`),
      ),
    );
    const created = results.flatMap((r) => (r.data ? [r.data] : []));
    expect(created).toHaveLength(9);
    for (const { error } of results.filter((r) => r.error)) {
      expect(error?.message).toBe("Agent limit reached");
    }

    // Archiving frees a place; restoring into a full business is refused.
    const toggle = (archived: boolean) =>
      owner.client.rpc("set_agent_archived", { agent: created[0]!, archived });
    expect((await toggle(true)).error).toBeNull();
    expect((await create(owner.client, owner.orgId)).error).toBeNull();
    expect((await toggle(false)).error?.message).toBe("Agent limit reached");
  });
});
