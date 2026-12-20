/**
 * What the login forms say when Supabase can't be reached. Added after a
 * connection drop showed the owner only "Something went wrong".
 */
import { AuthRetryableFetchError } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  forgotPasswordAction,
  logInAction,
  resetPasswordAction,
  signUpAction,
} from "@/lib/auth/actions";

vi.mock("@/lib/supabase/server", () => {
  const offline = async () => ({
    data: null,
    error: new AuthRetryableFetchError("fetch failed", 0),
  });
  return {
    createSupabaseServerClient: async () => ({
      auth: {
        signUp: offline,
        signInWithPassword: offline,
        resetPasswordForEmail: offline,
        getClaims: offline,
      },
    }),
  };
});
vi.mock("@/lib/env/public", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_APP_URL: "http://localhost:3000" }),
}));

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe("when the login service can't be reached", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  beforeEach(() => log.mockClear());

  const email = "someone@example.com";
  const password = "a long password";

  it.each([
    [
      "sign up",
      () => signUpAction({}, form({ fullName: "Sam", email, password })),
    ],
    ["log in", () => logInAction({}, form({ email, password }))],
    // Must not claim that an email was sent.
    ["forgot password", () => forgotPasswordAction({}, form({ email }))],
    // Must not claim that the reset link has expired.
    [
      "reset password",
      () =>
        resetPasswordAction({}, form({ password, confirmPassword: password })),
    ],
  ])("%s explains it's a connection problem", async (_name, submit) => {
    const state = await submit();
    expect(state.error).toMatch(/^We can't reach the login service/);
    expect(log).toHaveBeenCalledOnce();
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain(email);
    expect(logged).not.toContain(password);
  });
});
