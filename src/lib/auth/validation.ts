import { z } from "zod";

/**
 * Input rules for the authentication forms. Pure functions (no server or
 * database access) so they are unit tested directly and shared by every
 * auth Server Action.
 */

export const PASSWORD_MIN = 8;
// bcrypt (used by Supabase Auth) only reads the first 72 bytes.
export const PASSWORD_MAX = 72;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address.").max(254, "Email is too long."));

const password = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .refine(
    (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX,
    `Use at most ${PASSWORD_MAX} characters.`,
  );

export const signUpSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(100, "Name is too long."),
  email,
  password,
});

export const logInSchema = z.object({
  email,
  // Don't apply strength rules at login: an existing (older) password must
  // still work, and the error must not hint at the rules.
  password: z.string().min(1, "Enter your password.").max(1024),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords don't match.",
  });

/** First error message per field, for showing next to each input. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/**
 * Where to send the user after login or an email link. Only same-site
 * relative paths are allowed: anything else (e.g. "https://evil.example",
 * "//evil.example", "/\\evil.example") falls back to the dashboard. This
 * prevents "open redirect" phishing via crafted links.
 */
export function safeNextPath(
  value: unknown,
  fallback: string = "/dashboard",
): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) {
    return fallback;
  }
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\")) return fallback;
  // Reject control characters (e.g. a newline used to smuggle a header).
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    // A relative path resolved against a dummy origin must stay on it.
    const url = new URL(value, "http://internal.invalid");
    if (url.origin !== "http://internal.invalid") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
