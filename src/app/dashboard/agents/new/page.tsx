import type { Metadata } from "next";
import { Suspense } from "react";

import { NewAgentForm } from "@/components/agents/new-agent-form";
import { templateForIndustry } from "@/lib/agents/templates";
import { requireOrganization } from "@/lib/org/current";

export const metadata: Metadata = { title: "New agent" };

export default function NewAgentPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">New agent</h1>
        <p className="text-sm text-muted-foreground">
          Choose your type of business to start with ready-made instructions.
        </p>
      </div>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-96 rounded-lg border border-border bg-surface"
          />
        }
      >
        <FormForBusiness />
      </Suspense>
    </div>
  );
}

async function FormForBusiness() {
  const org = await requireOrganization();
  return (
    <NewAgentForm
      defaultTemplate={templateForIndustry(org.industry)}
      businessName={org.name}
    />
  );
}
