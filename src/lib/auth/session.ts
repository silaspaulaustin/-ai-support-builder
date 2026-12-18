import "server-only";

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
};

/**
 * The signed-in user for this request, or null.
 *
 * Uses `getClaims()`, which VERIFIES the session token's signature, rather
 * than `getSession()`, which only reads the cookie and must not be trusted
 * on the server. Wrapped in React `cache` so several components on one page
 * share a single check.
 *
 * Returns only the fields the UI needs (a "data transfer object"), never the
 * raw token or claims.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Supabase reads the clock (Date.now()) to check token expiry. With
  // Partial Prefetching, cookies can resolve during a prerender, and a clock
  // read there is an error. `io()` marks everything after it as per-request
  // only (Next.js docs: io → "Synchronous IO after request data").
  await io();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const claimedEmail = data.claims.email;
  return {
    id: data.claims.sub,
    email: typeof claimedEmail === "string" ? claimedEmail : null,
  };
});

/**
 * Use at the top of anything that requires a signed-in user (protected
 * pages, Server Actions). Redirects to the login page otherwise.
 *
 * The proxy (src/proxy.ts) also redirects signed-out visitors, but that is
 * only a fast first check; this is the authoritative one.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
