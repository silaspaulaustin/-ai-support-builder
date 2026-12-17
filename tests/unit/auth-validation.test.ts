import { describe, expect, it } from "vitest";

import {
  fieldErrors,
  logInSchema,
  resetPasswordSchema,
  safeNextPath,
  signUpSchema,
} from "@/lib/auth/validation";

describe("safeNextPath (open-redirect guard)", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/dashboard/agents?tab=2#top", "/dashboard/agents?tab=2#top"],
    ["/reset-password", "/reset-password"],
  ])("allows same-site path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    "https://evil.example",
    "http://evil.example/dashboard",
    "//evil.example",
    "//evil.example/dashboard",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "dashboard",
    "/dash\nboard",
    "/dash\u0000board",
    "",
    "/".padEnd(600, "a"),
  ])("rejects %j and falls back to /dashboard", (input) => {
    expect(safeNextPath(input)).toBe("/dashboard");
  });

  it("rejects non-strings", () => {
    expect(safeNextPath(null)).toBe("/dashboard");
    expect(safeNextPath(undefined)).toBe("/dashboard");
    expect(safeNextPath(42)).toBe("/dashboard");
  });

  it("uses a custom fallback", () => {
    expect(safeNextPath("https://evil.example", "/login")).toBe("/login");
  });
});

describe("signUpSchema", () => {
  const valid = {
    fullName: "  Ada Lovelace ",
    email: " Ada@Example.COM ",
    password: "correct horse",
  };

  it("accepts valid input and normalises name and email", () => {
    const result = signUpSchema.parse(valid);
    expect(result).toEqual({
      fullName: "Ada Lovelace",
      email: "ada@example.com",
      password: "correct horse",
    });
  });

  it("rejects a short password with a helpful message", () => {
    const result = signUpSchema.safeParse({ ...valid, password: "short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrors(result.error).password).toBe(
        "Use at least 8 characters.",
      );
    }
  });

  it("rejects a password over 72 bytes (bcrypt limit), counting bytes not characters", () => {
    // 19 four-byte emoji = 76 bytes but only 19 characters.
    const result = signUpSchema.safeParse({
      ...valid,
      password: "😀".repeat(19),
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email and a blank name", () => {
    const result = signUpSchema.safeParse({
      ...valid,
      email: "not-an-email",
      fullName: "   ",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrors(result.error);
      expect(errors.email).toBe("Enter a valid email address.");
      expect(errors.fullName).toBe("Enter your name.");
    }
  });

  it("does not echo the password in any error message", () => {
    const secret = "short";
    const result = signUpSchema.safeParse({ ...valid, password: secret });
    expect(result.success).toBe(false);
    if (!result.success) {
      for (const message of Object.values(fieldErrors(result.error))) {
        expect(message).not.toContain(secret);
      }
    }
  });
});

describe("logInSchema", () => {
  it("does not apply strength rules to existing passwords", () => {
    expect(
      logInSchema.safeParse({ email: "a@example.com", password: "old" })
        .success,
    ).toBe(true);
  });

  it("requires a password", () => {
    const result = logInSchema.safeParse({
      email: "a@example.com",
      password: "",
    });
    expect(result.success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("requires matching passwords and reports it on the confirm field", () => {
    const result = resetPasswordSchema.safeParse({
      password: "new password 1",
      confirmPassword: "new password 2",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrors(result.error)).toEqual({
        confirmPassword: "Passwords don't match.",
      });
    }
  });

  it("accepts matching strong passwords", () => {
    expect(
      resetPasswordSchema.safeParse({
        password: "new password 1",
        confirmPassword: "new password 1",
      }).success,
    ).toBe(true);
  });
});
