import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getPublicEnv } from "@/lib/env/public";

import type { Database } from "./database.types";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers,
 * acting AS THE SIGNED-IN USER (their session is read from cookies).
 *
 * Uses the publishable key, so Row Level Security still applies: this client
 * can only see and change what the current user is allowed to. This is the
 * default choice for server code.
 *
 * Create a new client per request; never share one between users.
 */
export async function createSupabaseServerClient() {
  const env = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Expected, not an error: Server Components can read cookies but
            // not write them. Writing refreshed session cookies is the job of
            // the session-refresh proxy, added with authentication (M3.1).
            // This is the pattern from Supabase's official Next.js guide.
          }
        },
      },
    },
  );
}
