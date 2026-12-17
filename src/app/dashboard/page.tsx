import type { Metadata } from "next";
import { Suspense } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Overview" };

export default function DashboardPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <Suspense
          fallback={<p className="text-sm text-muted-foreground">&nbsp;</p>}
        >
          <SignedInAs />
        </Suspense>
      </div>
      <EmptyState
        title="Set up your business"
        description="Next you'll add your business details, then create your first AI support agent. This step arrives in the next update."
      />
    </div>
  );
}

/** Authoritative auth check for this page (redirects if signed out). */
async function SignedInAs() {
  const user = await requireUser();
  return (
    <p className="text-sm text-muted-foreground">
      Signed in as{" "}
      <span className="font-medium text-foreground" data-testid="signed-in-as">
        {user.email}
      </span>
    </p>
  );
}
