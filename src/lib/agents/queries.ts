import "server-only";

import { z } from "zod";

import { requireOrganization } from "@/lib/org/current";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { agentConfigSchema, type AgentConfig } from "./config";

export type AgentStatus = "draft" | "published" | "inactive";

export type AgentSummary = {
  id: string;
  name: string;
  description: string;
  status: AgentStatus;
  archived: boolean;
};

export type AgentVersion = {
  id: string;
  version: number;
  name: string;
  createdAt: string;
  /** Null if saved in a format this app version can't read. */
  config: AgentConfig | null;
};

export type AgentDetail = AgentSummary & {
  config: AgentConfig;
  publishedVersionId: string | null;
  /** Newest first. */
  versions: AgentVersion[];
};

/** How many past versions the page lists. */
const VERSIONS_SHOWN = 20;

function fail(step: string, code: string | undefined): never {
  console.error(`[agents:${step}]`, { code });
  throw new Error("Could not load your agents.");
}

/** Every agent of the current business, including archived ones. */
export async function listAgents(): Promise<AgentSummary[]> {
  const org = await requireOrganization();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("agents")
    .select("id, name, description, status, archived_at")
    .eq("org_id", org.id)
    .order("created_at", { ascending: true });
  if (error) fail("list", error.code);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status as AgentStatus,
    archived: row.archived_at !== null,
  }));
}

/** One agent with its version history, or null if it isn't this business's. */
export async function getAgent(agentId: string): Promise<AgentDetail | null> {
  const org = await requireOrganization();
  if (!z.uuid().safeParse(agentId).success) return null;

  const supabase = await createSupabaseServerClient();
  const [agent, versions] = await Promise.all([
    supabase
      .from("agents")
      .select(
        "id, name, description, status, config, published_version_id, archived_at",
      )
      .eq("id", agentId)
      .eq("org_id", org.id)
      .maybeSingle(),
    supabase
      .from("agent_versions")
      .select("id, version, name, config, created_at")
      .eq("agent_id", agentId)
      .eq("org_id", org.id)
      .order("version", { ascending: false })
      .limit(VERSIONS_SHOWN),
  ]);
  if (agent.error) fail("get", agent.error.code);
  if (versions.error) fail("versions", versions.error.code);
  if (!agent.data) return null;

  const config = agentConfigSchema.safeParse(agent.data.config);
  if (!config.success) fail("config", "invalid_config");

  return {
    id: agent.data.id,
    name: agent.data.name,
    description: agent.data.description,
    status: agent.data.status as AgentStatus,
    archived: agent.data.archived_at !== null,
    config: config.data,
    publishedVersionId: agent.data.published_version_id,
    versions: versions.data.map((v) => ({
      id: v.id,
      version: v.version,
      name: v.name,
      createdAt: v.created_at,
      config: agentConfigSchema.safeParse(v.config).data ?? null,
    })),
  };
}
