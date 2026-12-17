import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES: readonly EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

/**
 * Landing point for links in Supabase Auth emails (sign-up confirmation and
 * password reset). Turns the link into a signed-in session, then redirects.
 *
 * Supports both link formats Supabase can send:
 *  - `?code=...`  (default email templates, "PKCE" flow). Must be opened in
 *    the same browser that requested it, because a matching secret was
 *    stored there as a cookie.
 *  - `?token_hash=...&type=...` (custom email templates). Works in any browser.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const isReset = next.startsWith("/reset-password");

  const supabase = await createSupabaseServerClient();
  let ok = false;

  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    ok = !error;
  }

  const target = new URL(request.nextUrl.origin);
  if (ok) {
    const destination = new URL(next, request.nextUrl.origin);
    return NextResponse.redirect(destination);
  }

  // Failure: expired/used link, or a "code" link opened in another browser.
  // For sign-up the email may still have been confirmed by Supabase before
  // the redirect, so point the user to login with an honest message.
  target.pathname = isReset ? "/forgot-password" : "/login";
  target.search = isReset ? "?error=reset_link" : "?error=confirm_link";
  return NextResponse.redirect(target);
}
