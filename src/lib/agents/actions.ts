"use server";

/**
 * Agent Server Actions (public HTTP endpoints, so each one checks the user
 * and validates input). The database functions and Row Level Security check
 * ownership and role again; that is the authoritative check.
 */
import type { PostgrestError } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireOrganization } from "@/lib/org/current";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  agentConfigSchema,
  agentFieldErrors,
  agentNameSchema,
  parseAgentForm,
} from "./config";
import type { AgentFormState } from "./form-state";
import { isTemplateKey, TEMPLATES } from "./templates";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const NOT_FOUND =
  "This agent can't be changed. It may be archived, or you may not have permission.";
const LIMIT =
  "You've reached the limit of 10 agents. Archive one to make room for another.";

/** Turns a database error into a message; logs unexpected ones (code only). */
function errorMessage(step: string, error: PostgrestError): string {
  if (error.message === "Agent limit reached") return LIMIT;
  if (error.code === "P0002" || error.code === "42501") return NOT_FOUND;
  console.error(`[agents:${step}]`, { code: error.code });
  return GENERIC_ERROR;
}

function readId(formData: FormData, field: string): string | null {
  return z.uuid().safeParse(formData.get(field)).data ?? null;
}

export async function createAgentAction(
  _prev: AgentFormState,
  formData: FormData,
): Promise<AgentFormState> {
  const org = await requireOrganization();

  const name = agentNameSchema.safeParse(String(formData.get("name") ?? ""));
  if (!name.success) {
    return {
      fieldErrors: { name: name.error.issues[0]?.message ?? "Check the name." },
    };
  }
  const template = formData.get("template");
  if (!isTemplateKey(template)) return { error: "Choose a template." };

  const supabase = await createSupabaseServerClient();
  const { data: agentId, error } = await supabase.rpc("create_agent", {
    org: org.id,
    agent_name: name.data,
    agent_use_case: template,
    agent_config: TEMPLATES[template].config(org.name),
  });
  if (error) return { error: errorMessage("create", error) };

  redirect(`/dashboard/agents/${agentId}`);
}

/** Saves the draft; with the "Publish" button, also makes it live. */
export async function saveAgentAction(
  _prev: AgentFormState,
  formData: FormData,
): Promise<AgentFormState> {
  const org = await requireOrganization();
  const agentId = readId(formData, "agentId");
  if (!agentId) return { error: NOT_FOUND };

  const parsed = parseAgentForm(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields. Nothing was saved.",
      fieldErrors: agentFieldErrors(parsed.error),
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: updated, error } = await supabase
    .from("agents")
    .update(parsed.data)
    .eq("id", agentId)
    .eq("org_id", org.id)
    .select("id");
  if (error) return { error: errorMessage("save", error) };
  // 0 rows: not this business's agent, no permission, or archived.
  if (updated.length !== 1) return { error: NOT_FOUND };

  if (formData.get("intent") !== "publish") {
    refresh();
    return { success: "Draft saved." };
  }

  const published = await supabase.rpc("publish_agent", { agent: agentId });
  refresh();
  if (published.error) {
    return {
      error: `Your draft was saved, but not published. ${errorMessage("publish", published.error)}`,
    };
  }
  return { success: `Published as version ${published.data}.` };
}

export async function setAgentActiveAction(
  _prev: AgentFormState,
  formData: FormData,
): Promise<AgentFormState> {
  await requireOrganization();
  const agentId = readId(formData, "agentId");
  if (!agentId) return { error: NOT_FOUND };

  const active = formData.get("active") === "true";
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_agent_active", {
    agent: agentId,
    active,
  });
  if (error) return { error: errorMessage("setActive", error) };
  refresh();
  return { success: active ? "Agent turned on." : "Agent turned off." };
}

export async function setAgentArchivedAction(
  _prev: AgentFormState,
  formData: FormData,
): Promise<AgentFormState> {
  await requireOrganization();
  const agentId = readId(formData, "agentId");
  if (!agentId) return { error: NOT_FOUND };

  const archived = formData.get("archived") === "true";
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_agent_archived", {
    agent: agentId,
    archived,
  });
  if (error) return { error: errorMessage("setArchived", error) };
  if (archived) redirect("/dashboard/agents");
  refresh();
  return { success: "Agent restored." };
}

/** Copies a past version into the draft. What's live does not change. */
export async function restoreVersionAction(
  _prev: AgentFormState,
  formData: FormData,
): Promise<AgentFormState> {
  const org = await requireOrganization();
  const agentId = readId(formData, "agentId");
  const versionId = readId(formData, "versionId");
  if (!agentId || !versionId) return { error: NOT_FOUND };

  const supabase = await createSupabaseServerClient();
  const { data: version, error } = await supabase
    .from("agent_versions")
    .select("version, name, config")
    .eq("id", versionId)
    .eq("agent_id", agentId)
    .eq("org_id", org.id)
    .maybeSingle();
  if (error) return { error: errorMessage("readVersion", error) };
  if (!version) return { error: NOT_FOUND };

  const config = agentConfigSchema.safeParse(version.config);
  if (!config.success) return { error: "This version can't be restored." };

  const { data: updated, error: updateError } = await supabase
    .from("agents")
    .update({ name: version.name, config: config.data })
    .eq("id", agentId)
    .eq("org_id", org.id)
    .select("id");
  if (updateError) return { error: errorMessage("restore", updateError) };
  if (updated.length !== 1) return { error: NOT_FOUND };

  refresh();
  return {
    success: `Version ${version.version} copied into your draft. Publish to make it live.`,
  };
}
