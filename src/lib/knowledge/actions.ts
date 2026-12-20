"use server";

/**
 * Knowledge base Server Actions (public HTTP endpoints, so each one checks
 * the user and validates input). The database functions check ownership and
 * role again; that is the authoritative check.
 */
import type { PostgrestError } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";

import type { FormState } from "@/lib/forms/form-state";
import {
  requireOrganization,
  type CurrentOrganization,
} from "@/lib/org/current";
import { normalizeWebsiteUrl } from "@/lib/org/validation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { checkFile } from "./limits";
import { BUCKET, processSource } from "./process";
import { parseKnowledgeText } from "./validation";

const LIST = "/dashboard/knowledge";
const GENERIC_ERROR = "Something went wrong. Please try again.";
const NOT_FOUND =
  "This item can't be changed. It may have been deleted, or you may not have permission.";

/** Turns a database error into a message; logs unexpected ones (code only). */
function errorMessage(step: string, error: PostgrestError): string {
  if (error.message === "Knowledge limit reached") {
    return "You've reached the limit of 200 items. Delete one to make room.";
  }
  if (error.message === "File limit reached") {
    return "You've reached the limit of 25 files. Delete one to make room.";
  }
  if (error.code === "P0002" || error.code === "42501") return NOT_FOUND;
  console.error(`[knowledge:${step}]`, { code: error.code });
  return GENERIC_ERROR;
}

function readId(value: unknown): string | null {
  return z.uuid().safeParse(value).data ?? null;
}

const canManage = (org: CurrentOrganization) =>
  org.role === "owner" || org.role === "admin";

/** Adds a question and answer, or a text. */
export async function addTextAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const org = await requireOrganization();
  const type = formData.get("type") === "faq" ? "faq" : "text";
  const input = parseKnowledgeText(type, formData);
  if (!input.ok) return { fieldErrors: input.fieldErrors };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("create_knowledge_source", {
    org: org.id,
    source_type: type,
    source_title: input.title,
    source_content: input.content,
  });
  if (error) return { error: errorMessage("addText", error) };
  redirect(LIST);
}

export async function updateTextAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireOrganization();
  const id = readId(formData.get("sourceId"));
  if (!id) return { error: NOT_FOUND };
  const type = formData.get("type") === "faq" ? "faq" : "text";
  const input = parseKnowledgeText(type, formData);
  if (!input.ok) return { fieldErrors: input.fieldErrors };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("update_knowledge_text", {
    source: id,
    source_title: input.title,
    source_content: input.content,
  });
  if (error) return { error: errorMessage("updateText", error) };
  refresh();
  return { success: "Saved." };
}

/** Adds one web page and starts reading it in the background. */
export async function addPageAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const org = await requireOrganization();
  const url = normalizeWebsiteUrl(String(formData.get("url") ?? ""));
  if (!url) {
    return {
      fieldErrors: { url: "Enter a page address like example.com/services." },
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc("create_knowledge_source", {
    org: org.id,
    source_type: "url",
    // Replaced by the page's own title once it has been read.
    source_title: url.replace(/^https?:\/\//, "").slice(0, 300),
    source_url: url,
  });
  if (error) return { error: errorMessage("addPage", error) };
  after(() => processSource(id));
  redirect(LIST);
}

export type PreparedUpload =
  | {
      ok: true;
      sourceId: string;
      path: string;
      token: string;
      mimeType: string;
    }
  | { ok: false; error: string };

/**
 * Step 1 of an upload: checks the file's details and returns a one-time
 * permission to upload to exactly one place in private storage. The browser
 * then sends the file there directly, because requests to our own server
 * have a small size limit when hosted.
 */
export async function prepareUploadAction(
  name: string,
  size: number,
): Promise<PreparedUpload> {
  const org = await requireOrganization();
  const file = checkFile(String(name), Number(size));
  if (!file.ok) return file;

  const supabase = await createSupabaseServerClient();
  const { data: sourceId, error } = await supabase.rpc(
    "create_knowledge_source",
    {
      org: org.id,
      source_type: "file",
      source_title: file.title,
      file_mime_type: file.mimeType,
      file_size_bytes: size,
    },
  );
  if (error) return { ok: false, error: errorMessage("prepareUpload", error) };

  // The call above proved this user may add files to this business.
  const path = `${org.id}/${sourceId}`;
  const upload = await createSupabaseAdminClient()
    .storage.from(BUCKET)
    .createSignedUploadUrl(path);
  if (upload.error) {
    console.error("[knowledge:signUpload]", { name: upload.error.name });
    await supabase.rpc("delete_knowledge_source", { source: sourceId });
    return { ok: false, error: GENERIC_ERROR };
  }
  return {
    ok: true,
    sourceId,
    path,
    token: upload.data.token,
    mimeType: file.mimeType,
  };
}

/** Step 2: the browser finished uploading, so start reading the file. */
export async function finishUploadAction(
  sourceId: string,
): Promise<{ error: string }> {
  await requireOrganization();
  const id = readId(sourceId);
  if (!id) return { error: NOT_FOUND };
  const error = await queueAndRead(id);
  if (error) return { error };
  redirect(LIST);
}

async function queueAndRead(id: string): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("queue_knowledge_source", {
    source: id,
  });
  if (error) return errorMessage("queue", error);
  after(() => processSource(id));
  return null;
}

/** Tries a failed item again, or reads a web page again. */
export async function readAgainAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireOrganization();
  const id = readId(formData.get("sourceId"));
  if (!id) return { error: NOT_FOUND };
  const error = await queueAndRead(id);
  if (error) return { error };
  refresh();
  return {};
}

/** Permanently deletes an item and its stored file. Returns an error or null. */
async function deleteSource(id: string): Promise<string | null> {
  const org = await requireOrganization();
  if (!canManage(org)) return NOT_FOUND;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("knowledge_sources")
    .select("storage_path")
    .eq("id", id)
    .eq("org_id", org.id)
    .maybeSingle();
  if (error) return errorMessage("readForDelete", error);
  if (!data) return NOT_FOUND;

  // The file goes first: if this fails, the item is still listed and the
  // owner can try again, so a file is never left behind unseen.
  if (data.storage_path) {
    const removed = await createSupabaseAdminClient()
      .storage.from(BUCKET)
      .remove([data.storage_path]);
    if (removed.error) {
      console.error("[knowledge:removeFile]", { name: removed.error.name });
      return "The file couldn't be deleted. Please try again.";
    }
  }

  const deleted = await supabase.rpc("delete_knowledge_source", { source: id });
  return deleted.error ? errorMessage("delete", deleted.error) : null;
}

export async function deleteSourceAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = readId(formData.get("sourceId"));
  const error = id ? await deleteSource(id) : NOT_FOUND;
  if (error) return { error };
  redirect(LIST);
}

/** Cleans up after an upload that failed in the browser. */
export async function cancelUploadAction(sourceId: string): Promise<void> {
  const id = readId(sourceId);
  if (id) await deleteSource(id);
}
