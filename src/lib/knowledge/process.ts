import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

import { ReadError } from "./errors";
import { extractFileText } from "./extract";
import { fetchPage } from "./fetch-page";

/**
 * Background reading of files and web pages.
 *
 * Runs without a user, so it uses the admin client (which bypasses Row Level
 * Security). It only ever touches the one source it claimed, whose business
 * was checked when the owner added it.
 */

export const BUCKET = "knowledge";

const GENERIC_ERROR = "Something went wrong while reading this. Try again.";

/** Reads one queued source. Does nothing if another worker has it. */
export async function processSource(sourceId: string): Promise<void> {
  const supabase = createSupabaseAdminClient();
  const { data: claimed, error: claimError } = await supabase
    .rpc("claim_knowledge_source", { source: sourceId })
    .maybeSingle();
  if (claimError) {
    console.error("[knowledge:claim]", { code: claimError.code });
    return;
  }
  if (!claimed) return;

  let result:
    | { status: "ready"; content: string; title?: string; error_message: null }
    | { status: "failed"; error_message: string };
  try {
    if (claimed.type === "url" && claimed.url) {
      const page = await fetchPage(claimed.url);
      result = {
        status: "ready",
        title: page.title,
        content: page.text,
        error_message: null,
      };
    } else if (claimed.storage_path && claimed.mime_type) {
      const file = await supabase.storage
        .from(BUCKET)
        .download(claimed.storage_path);
      if (file.error) {
        throw new ReadError(
          "The uploaded file couldn't be found. Delete this and upload it again.",
        );
      }
      const data = new Uint8Array(await file.data.arrayBuffer());
      const content = await extractFileText(data, claimed.mime_type);
      result = { status: "ready", content, error_message: null };
    } else {
      throw new Error("Source has nothing to read");
    }
  } catch (error) {
    if (!(error instanceof ReadError)) {
      // Name only: the message could contain the document's text.
      console.error("[knowledge:process]", {
        sourceId,
        name: error instanceof Error ? error.name : "unknown",
      });
    }
    result = {
      status: "failed",
      error_message: error instanceof ReadError ? error.message : GENERIC_ERROR,
    };
  }

  // Matching claim_id: if this took so long that another worker took over,
  // or the owner deleted the source, this changes nothing.
  const { error } = await supabase
    .from("knowledge_sources")
    .update({ ...result, last_processed_at: new Date().toISOString() })
    .eq("id", sourceId)
    .eq("claim_id", claimed.claim_id!);
  if (error) console.error("[knowledge:save]", { sourceId, code: error.code });
}

/**
 * Safety net for work that was cut off, e.g. by a server restart. Called on a
 * schedule through /api/jobs/knowledge.
 */
export async function processUnfinishedSources(): Promise<{
  processed: number;
}> {
  const supabase = createSupabaseAdminClient();
  const minutesAgo = (n: number) =>
    new Date(Date.now() - n * 60_000).toISOString();

  // Gave up: it was cut off on all three attempts.
  const gaveUp = await supabase
    .from("knowledge_sources")
    .update({ status: "failed", error_message: GENERIC_ERROR })
    .eq("status", "processing")
    .gte("attempts", 3)
    .lt("claimed_at", minutesAgo(5));
  if (gaveUp.error) throw new Error("Could not update unfinished sources");

  const { data, error } = await supabase
    .from("knowledge_sources")
    .select("id")
    .in("status", ["queued", "processing"])
    // Newer ones are being handled by the request that queued them.
    .lt("updated_at", minutesAgo(5))
    .order("updated_at")
    .limit(5);
  if (error) throw new Error("Could not list unfinished sources");

  for (const { id } of data) await processSource(id);
  return { processed: data.length };
}
