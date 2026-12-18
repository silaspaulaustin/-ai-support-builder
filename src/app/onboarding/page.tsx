import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/session";
import { getCurrentOrganization } from "@/lib/org/current";

/**
 * Business setup, shown after the first login. The card and heading are
 * prerendered; the form needs the session, so it streams in.
 */
export default function OnboardingPage() {
  return (
    <AuthCard
      title="Set up your business"
      description="A few details so we can tailor your AI support agent. It takes under a minute."
    >
      <Suspense fallback={<FormSkeleton />}>
        <OnboardingGate />
      </Suspense>
    </AuthCard>
  );
}

/** Authoritative checks for this page: signed in, and setup not yet done. */
async function OnboardingGate() {
  const user = await requireUser();
  const org = await getCurrentOrganization();
  if (org?.onboardingCompleted) redirect("/dashboard");

  return (
    <div className="flex flex-col gap-6">
      <OnboardingForm
        defaults={
          org ? { name: org.name, industry: org.industry ?? "" } : undefined
        }
      />
      <form
        action={signOutAction}
        className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-muted-foreground"
      >
        <span>
          Signed in as{" "}
          <span className="font-medium text-foreground">{user.email}</span>
        </span>
        <Button type="submit" variant="ghost" size="sm">
          Sign out
        </Button>
      </form>
    </div>
  );
}

/** Same height as the form, so nothing jumps when it arrives. */
function FormSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="h-5 w-28 rounded bg-surface-muted" />
          <div className="h-10 rounded-md bg-surface-muted" />
        </div>
      ))}
      <div className="h-10 rounded-md bg-surface-muted" />
    </div>
  );
}
