import "server-only";

import { z } from "zod";

import { requireOrganization } from "@/lib/org/current";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SourceType = "file" | "url" | "faq" | "text";
export type SourceStatus =
  "uploading" | "queued" | "processing" | "ready" | "failed";

export type SourceSummary = {
  id: string;
  type: SourceType;
  title: string;
  status: SourceStatus;
  errorMessage: string | null;
};

export type SourceDetail = SourceSummary & {
  content: string | null;
  url: string | null;
  lastProcessedAt: string | null;
};

const SUMMARY_COLUMNS = "id, type, title, status, error_message";

type SummaryRow = {
  id: string;
  type: string;
  title: string;
  status: string;
  error_message: string | null;
};

const toSummary = (row: SummaryRow): SourceSummary => ({
  id: row.id,
  type: row.type as SourceType,
  title: row.title,
  status: row.status as SourceStatus,
  errorMessage: row.error_message,
});

function fail(step: string, code: string): never {
  console.error(`[knowledge:${step}]`, { code });
  throw new Error("Could not load your knowledge.");
}

/** Everything the current business has added, newest first (without text). */
export async function listSources(): Promise<SourceSummary[]> {
  const org = await requireOrganization();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("knowledge_sources")
    .select(SUMMARY_COLUMNS)
    .eq("org_id", org.id)
    .order("created_at", { ascending: false });
  if (error) fail("list", error.code);
  return data.map(toSummary);
}

/** One source with its text, or null if it isn't this business's. */
export async function getSource(id: string): Promise<SourceDetail | null> {
  const org = await requireOrganization();
  if (!z.uuid().safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("knowledge_sources")
    .select(`${SUMMARY_COLUMNS}, content, url, last_processed_at`)
    .eq("id", id)
    .eq("org_id", org.id)
    .maybeSingle();
  if (error) fail("get", error.code);
  if (!data) return null;
  return {
    ...toSummary(data),
    content: data.content,
    url: data.url,
    lastProcessedAt: data.last_processed_at,
  };
}
