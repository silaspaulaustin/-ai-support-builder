"use server";

/**
 * Authentication Server Actions.
 *
 * Server Actions are public HTTP endpoints (anyone can call them, not just
 * our forms), so each one validates its input on the server and never trusts
 * the browser. Messages are deliberately generic where a specific one would
 * reveal whether an email address has an account ("account enumeration").
 */
import {
  isAuthRetryableFetchError,
  type AuthError,
} from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { getPublicEnv } from "@/lib/env/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import type { AuthFormState } from "./form-state";
import {
  fieldErrors,
  forgotPasswordSchema,
  logInSchema,
  resetPasswordSchema,
  safeNextPath,
  signUpSchema,
} from "./validation";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const UNREACHABLE =
  "We can't reach the login service right now. Check your internet connection, wait a moment, then try again.";
const RATE_LIMITED =
  "Too many attempts. Please wait a few minutes and try again.";

/**
 * A message for problems that have nothing to do with what the user typed,
 * or null. Safe to show: it's the same whether or not the account exists.
 */
function serviceProblem(action: string, error: AuthError): string | null {
  if (isRateLimited(error)) return RATE_LIMITED;
  // No answer from Supabase: no connection, or an outage on their side.
  if (isAuthRetryableFetchError(error)) {
    logAuthError(action, error);
    return UNREACHABLE;
  }
  return null;
}

function isRateLimited(error: AuthError): boolean {
  return (
    error.status === 429 ||
    error.code === "over_email_send_rate_limit" ||
    error.code === "over_request_rate_limit"
  );
}

/** Log enough to debug, never the user's email or password. */
function logAuthError(action: string, error: AuthError) {
  console.error(`[auth:${action}]`, {
    code: error.code,
    status: error.status,
    name: error.name,
  });
}

/** Absolute URL for links inside auth emails (from config, not request headers). */
function confirmUrl(next: string): string {
  const base = getPublicEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}/auth/confirm?next=${encodeURIComponent(next)}`;
}

export async function signUpAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const values = {
    email: String(formData.get("email") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
  };
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Read by the database trigger that creates the user's profile.
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: confirmUrl("/dashboard"),
    },
  });

  if (error) {
    const problem = serviceProblem("signUp", error);
    if (problem) return { error: problem, values };
    if (error.code === "weak_password") {
      return {
        fieldErrors: { password: "Choose a stronger password." },
        values,
      };
    }
    // With email confirmation on, Supabase does NOT error for an existing
    // email (it pretends to succeed), so this path can't reveal accounts.
    logAuthError("signUp", error);
    return { error: GENERIC_ERROR, values };
  }

  // Only possible if email confirmation were turned off in Supabase.
  if (data.session) redirect("/dashboard");
  redirect("/check-email");
}

export async function logInAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = logInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    const problem = serviceProblem("logIn", error);
    if (problem) return { error: problem, values };
    if (error.code === "email_not_confirmed") {
      // Safe to say: Supabase only returns this after checking the password.
      return {
        error:
          "Please confirm your email first. Open the link we emailed you when you signed up, then log in here. If you can't find it, check your spam folder.",
        values,
      };
    }
    if (error.code === "invalid_credentials") {
      return {
        error:
          "Incorrect email or password. Check both and try again, or use “Forgot password?” to choose a new one.",
        values,
      };
    }
    logAuthError("logIn", error);
    return { error: GENERIC_ERROR, values };
  }

  redirect(safeNextPath(formData.get("next")));
}

export async function forgotPasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    { redirectTo: confirmUrl("/reset-password") },
  );

  if (error) {
    const problem = serviceProblem("forgotPassword", error);
    if (problem) return { error: problem, values };
    // Other errors: still show the same "check your email" page, so the
    // response never depends on whether the account exists.
    logAuthError("forgotPassword", error);
  }
  redirect("/check-email");
}

export async function resetPasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createSupabaseServerClient();
  // The reset link signed the user in (via /auth/confirm). No session means
  // the link was not used, has expired, or was opened in another browser.
  const { data: claims, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError && isAuthRetryableFetchError(claimsError)) {
    logAuthError("resetPassword", claimsError);
    return { error: UNREACHABLE };
  }
  if (!claims?.claims?.sub) {
    return {
      error:
        "Your reset link has expired or was opened in a different browser. Please request a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    const problem = serviceProblem("resetPassword", error);
    if (problem) return { error: problem };
    if (error.code === "same_password") {
      return {
        fieldErrors: {
          password: "Choose a password different from your current one.",
        },
      };
    }
    if (error.code === "weak_password") {
      return { fieldErrors: { password: "Choose a stronger password." } };
    }
    logAuthError("resetPassword", error);
    return { error: GENERIC_ERROR };
  }

  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) logAuthError("signOut", error);
  redirect("/login?signedOut=1");
}
