import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { LogInForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Log in" };

export default function LogInPage() {
  return (
    <AuthCard
      title="Log in"
      description="Use the email and password you signed up with. If you've just signed up, open the confirmation link in your email first."
    >
      {/* The form reads the URL (?next=, notices), which is only known per
          request, so it renders inside Suspense; the card is static. */}
      <Suspense>
        <LogInForm />
      </Suspense>
    </AuthCard>
  );
}
