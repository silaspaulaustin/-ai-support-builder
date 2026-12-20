import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AddSource } from "@/components/knowledge/add-source";
import { requireOrganization } from "@/lib/org/current";

export const metadata: Metadata = { title: "Add knowledge" };

export default function AddKnowledgePage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link
        href="/dashboard/knowledge"
        className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        ← All knowledge
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Add knowledge</h1>
      <Suspense>
        <FormForBusiness />
      </Suspense>
    </div>
  );
}

async function FormForBusiness() {
  await requireOrganization();
  return <AddSource />;
}
