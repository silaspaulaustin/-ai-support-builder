import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getPublicEnv } from "@/lib/env/public";

import type { Database } from "./database.types";

/** Pages that require a signed-in user. */
const PROTECTED_PREFIXES = ["/dashboard", "/onboarding"];
/** Pages that make no sense when already signed in. */
const SIGNED_OUT_ONLY = ["/login", "/signup"];

function matches(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Runs on each page request (see src/proxy.ts):
 *  1. Refreshes the Supabase session if its access token is about to expire,
 *     writing the new cookies to BOTH the request (so this render sees them)
 *     and the response (so the browser keeps them).
 *  2. Fast, optimistic redirects. The authoritative check is still
 *     requireUser() in each protected page and action.
 *
 * Pattern from Supabase's official Next.js server-side auth guide.
 */
export async function updateSession(request: NextRequest) {
  const env = getPublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // e.g. Cache-Control: no-store, so a CDN never caches a response
          // that sets someone's session cookie.
          for (const [key, value] of Object.entries(headers ?? {})) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Do not put code between createServerClient and getClaims(): this call
  // is what triggers the refresh.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  let redirectTo: URL | null = null;
  if (!signedIn && matches(pathname, PROTECTED_PREFIXES)) {
    redirectTo = new URL("/login", request.url);
    redirectTo.searchParams.set("next", `${pathname}${search}`);
  } else if (signedIn && matches(pathname, SIGNED_OUT_ONLY)) {
    redirectTo = new URL("/dashboard", request.url);
  }

  if (redirectTo) {
    const redirect = NextResponse.redirect(redirectTo);
    // Keep any refreshed session cookies on the redirect too.
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    return redirect;
  }
  return response;
}
