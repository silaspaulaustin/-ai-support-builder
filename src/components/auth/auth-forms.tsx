"use client";

/**
 * The four authentication forms. Each posts to a Server Action
 * (src/lib/auth/actions.ts) via React's `useActionState`, which gives us the
 * action's returned errors and a `pending` flag for the button spinner.
 *
 * The forms also work before JavaScript loads (plain HTML form posts).
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  forgotPasswordAction,
  logInAction,
  resetPasswordAction,
  signUpAction,
} from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";
import { PASSWORD_MIN } from "@/lib/auth/validation";

import { FormAlert } from "./form-alert";

const linkClass =
  "font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring";

export function SignUpForm() {
  const [state, action, pending] = useActionState(
    signUpAction,
    initialAuthFormState,
  );
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
      <Input
        label="Your name"
        name="fullName"
        autoComplete="name"
        required
        defaultValue={state.values?.fullName}
        error={state.fieldErrors?.fullName}
      />
      <Input
        label="Work email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint={`At least ${PASSWORD_MIN} characters.`}
        error={state.fieldErrors?.password}
      />
      <Button type="submit" loading={pending} className="w-full">
        Create account
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className={linkClass}>
          Log in
        </Link>
      </p>
    </form>
  );
}

const loginNotices: Record<string, { tone: "error" | "info"; text: string }> = {
  signedOut: { tone: "info", text: "You've been signed out." },
  confirm_link: {
    tone: "error",
    text: "We couldn't sign you in from that link (it may have expired or been opened in a different browser). If you've already confirmed your email, just log in below.",
  },
};

export function LogInForm() {
  const searchParams = useSearchParams();
  const [state, action, pending] = useActionState(
    logInAction,
    initialAuthFormState,
  );
  const notice =
    loginNotices[searchParams.get("error") ?? ""] ??
    (searchParams.get("signedOut") ? loginNotices.signedOut : undefined);

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {state.error ? (
        <FormAlert tone="error">{state.error}</FormAlert>
      ) : (
        notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>
      )}
      {/* Validated again on the server (safeNextPath) before redirecting. */}
      <input type="hidden" name="next" value={searchParams.get("next") ?? ""} />
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <div className="-mt-1 text-right text-sm">
        <Link href="/forgot-password" className={linkClass}>
          Forgot password?
        </Link>
      </div>
      <Button type="submit" loading={pending} className="w-full">
        Log in
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href="/signup" className={linkClass}>
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const [state, action, pending] = useActionState(
    forgotPasswordAction,
    initialAuthFormState,
  );
  const expired = searchParams.get("error") === "reset_link";

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {state.error ? (
        <FormAlert tone="error">{state.error}</FormAlert>
      ) : (
        expired && (
          <FormAlert tone="error">
            That reset link has expired or was opened in a different browser.
            Request a new one below and open it in this browser.
          </FormAlert>
        )
      )}
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Button type="submit" loading={pending} className="w-full">
        Send reset link
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/login" className={linkClass}>
          Back to log in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(
    resetPasswordAction,
    initialAuthFormState,
  );
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      {state.error && (
        <FormAlert tone="error">
          {state.error}{" "}
          <Link href="/forgot-password" className={linkClass}>
            Request a new link
          </Link>
        </FormAlert>
      )}
      <Input
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint={`At least ${PASSWORD_MIN} characters.`}
        error={state.fieldErrors?.password}
      />
      <Input
        label="Confirm new password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirmPassword}
      />
      <Button type="submit" loading={pending} className="w-full">
        Update password
      </Button>
    </form>
  );
}
