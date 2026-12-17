import { existsSync } from "node:fs";

import { parseEnv, serverEnvSchema, type ServerEnv } from "@/lib/env/schema";

/**
 * Loads .env.local (if present) for integration tests, which talk to the
 * real Supabase dev project.
 *
 * Returns null when the Supabase settings are absent (e.g. a fresh clone
 * without .env.local). Callers then SKIP (visibly reported as "skipped",
 * never silently passed). In CI, REQUIRE_INTEGRATION_TESTS=1 turns that
 * skip into a failure; CI starts a temporary Supabase for these tests.
 */
export function loadIntegrationEnv(): ServerEnv | null {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    // CI sets this so database tests can never silently stop running.
    if (process.env.REQUIRE_INTEGRATION_TESTS === "1") {
      throw new Error(
        "REQUIRE_INTEGRATION_TESTS=1 but Supabase settings are missing.",
      );
    }
    return null;
  }
  // If the settings are present but invalid, fail loudly rather than skip.
  return parseEnv(serverEnvSchema, process.env);
}
