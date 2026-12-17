import { existsSync } from "node:fs";

import { parseEnv, serverEnvSchema, type ServerEnv } from "@/lib/env/schema";

/**
 * Loads .env.local (if present) for integration tests, which talk to the
 * real Supabase dev project.
 *
 * Returns null when the Supabase settings are absent — e.g. in GitHub CI,
 * which has no database yet. Callers then SKIP (visibly reported as
 * "skipped", never silently passed).
 */
export function loadIntegrationEnv(): ServerEnv | null {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  // If the settings are present but invalid, fail loudly rather than skip.
  return parseEnv(serverEnvSchema, process.env);
}
