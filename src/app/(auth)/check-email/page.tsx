import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";

export const metadata: Metadata = { title: "Check your email" };

/**
 * Shown after sign-up and after a password-reset request. The wording is the
 * same whether or not an account exists, so it can't be used to discover
 * which emails are registered.
 */
export default function CheckEmailPage() {
  return (
    <AuthCard title="Check your email">
      <div className="flex flex-col gap-3 text-sm leading-relaxed">
        <p>
          If the address you entered can receive our emails, a link is on its
          way. Open it in <strong>this browser</strong> to continue.
        </p>
        <p className="text-muted-foreground">
          It can take a minute or two. If you don&apos;t see it, check your spam
          folder.
        </p>
        <p>
          <Link
            href="/login"
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            Back to log in
          </Link>
        </p>
      </div>
    </AuthCard>
  );
}
