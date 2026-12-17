import { createBrowserClient } from "@supabase/ssr";

import { getPublicEnv } from "@/lib/env/public";

import type { Database } from "./database.types";

/**
 * Supabase client for Client Components (runs in the browser).
 *
 * Uses the PUBLISHABLE key, which is safe to expose: everything it can do is
 * limited by Row Level Security to what the signed-in user is allowed.
 */
export function createSupabaseBrowserClient() {
  const env = getPublicEnv();
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
