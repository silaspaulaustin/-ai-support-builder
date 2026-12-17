import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getServerEnv } from "@/lib/env/server";

import type { Database } from "./database.types";

/**
 * Supabase "service" client using the SECRET key.
 *
 * ⚠️  This client BYPASSES Row Level Security. It can read and write every
 * organization's data. Use it only for trusted server work that has no user
 * session (background jobs, the public widget API, webhooks), and only after
 * the calling code has checked permissions itself — e.g. never pass it an
 * org id taken from a request without first verifying it.
 *
 * `server-only` makes the build fail if this file is ever imported into
 * browser code, so the secret key cannot be bundled by accident.
 */
export function createSupabaseAdminClient() {
  const env = getServerEnv();
  return createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SECRET_KEY,
    {
      auth: {
        // No user session: this client never signs in or stores tokens.
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
