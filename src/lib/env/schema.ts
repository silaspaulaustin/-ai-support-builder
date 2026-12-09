import { z } from "zod";

/**
 * Environment variable schemas.
 *
 * Why this exists: a missing or malformed setting (e.g. a Supabase URL with a
 * typo) should fail loudly at the point of use with a clear message, instead
 * of surfacing later as a confusing runtime error.
 *
 * This file is pure (no `process.env` access) so it can be unit tested.
 */

/** Variables that are safe to ship to the browser (NEXT_PUBLIC_*). */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

/** Server-only secrets. These must never be imported into client code. */
export const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SECRET_KEY: z.string().min(1),
  /** Protects internal job endpoints (/api/jobs/*). */
  JOBS_SECRET: z.string().min(32, "must be at least 32 characters"),
  // AI providers become required in Phase 3 (M3.5 / M3.6).
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {
  // Declared explicitly (not as a constructor parameter property) so this
  // file is plain "erasable" TypeScript that Node can run directly — used by
  // scripts/check-env.mts.
  readonly problems: string[];

  constructor(problems: string[]) {
    super(
      `Invalid or missing environment variables:\n${problems
        .map((p) => `  - ${p}`)
        .join("\n")}\nSee .env.example for the full list.`,
    );
    this.name = "EnvValidationError";
    this.problems = problems;
  }
}

/**
 * Validate `source` against `schema`.
 * Error messages name the variable and the problem but NEVER include the
 * value, so secrets can't leak into logs.
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined>,
): z.infer<T> {
  // Treat empty strings as "not set" (common in .env templates).
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, v]) => v !== undefined && v !== ""),
  );
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const key = issue.path.join(".") || "(root)";
      const isMissing = issue.code === "invalid_type" && !(key in cleaned);
      return `${key}: ${isMissing ? "is required" : issue.message}`;
    });
    throw new EnvValidationError(problems);
  }
  return result.data;
}
