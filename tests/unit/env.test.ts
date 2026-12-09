import { describe, expect, it } from "vitest";

import {
  EnvValidationError,
  parseEnv,
  publicEnvSchema,
  serverEnvSchema,
} from "@/lib/env/schema";

const validServer = {
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_super_sensitive_value",
  JOBS_SECRET: "x".repeat(32),
};

function captureError(fn: () => unknown): EnvValidationError {
  try {
    fn();
  } catch (e) {
    if (e instanceof EnvValidationError) return e;
    throw e;
  }
  throw new Error("expected EnvValidationError");
}

describe("parseEnv", () => {
  it("accepts a complete, valid server environment", () => {
    const env = parseEnv(serverEnvSchema, validServer);
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://abc.supabase.co");
    expect(env.ANTHROPIC_API_KEY).toBeUndefined();
  });

  it("reports every missing variable by name", () => {
    const err = captureError(() => parseEnv(serverEnvSchema, {}));
    expect(err.problems).toEqual(
      expect.arrayContaining([
        "NEXT_PUBLIC_APP_URL: is required",
        "SUPABASE_SECRET_KEY: is required",
        "JOBS_SECRET: is required",
      ]),
    );
  });

  it("treats empty strings as missing", () => {
    const err = captureError(() =>
      parseEnv(serverEnvSchema, { ...validServer, SUPABASE_SECRET_KEY: "" }),
    );
    expect(err.problems).toEqual(["SUPABASE_SECRET_KEY: is required"]);
  });

  it("rejects a malformed URL", () => {
    const err = captureError(() =>
      parseEnv(publicEnvSchema, {
        ...validServer,
        NEXT_PUBLIC_SUPABASE_URL: "not a url",
      }),
    );
    expect(err.problems[0]).toMatch(/^NEXT_PUBLIC_SUPABASE_URL: /);
  });

  it("rejects a JOBS_SECRET that is too short", () => {
    const err = captureError(() =>
      parseEnv(serverEnvSchema, { ...validServer, JOBS_SECRET: "short" }),
    );
    expect(err.problems).toEqual([
      "JOBS_SECRET: must be at least 32 characters",
    ]);
  });

  it("never includes secret values in the error message", () => {
    const secret = "sb_secret_DO_NOT_LEAK";
    const err = captureError(() =>
      parseEnv(serverEnvSchema, {
        ...validServer,
        SUPABASE_SECRET_KEY: secret,
        JOBS_SECRET: "too-short-but-secret",
      }),
    );
    expect(err.message).not.toContain(secret);
    expect(err.message).not.toContain("too-short-but-secret");
  });

  it("public schema ignores server-only secrets", () => {
    const env = parseEnv(publicEnvSchema, validServer);
    expect(env).not.toHaveProperty("SUPABASE_SECRET_KEY");
  });
});
