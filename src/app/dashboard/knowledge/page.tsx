import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  RefreshWhileReading,
  SourceStatusBadge,
} from "@/components/knowledge/source-status";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listSources, type SourceType } from "@/lib/knowledge/queries";

export const metadata: Metadata = { title: "Knowledge" };

const typeLabels: Record<SourceType, string> = {
  file: "File",
  url: "Web page",
  faq: "Question and answer",
  text: "Text",
};

export default function KnowledgePage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Knowledge</h1>
        <Link href="/dashboard/knowledge/new" className={buttonClasses()}>
          Add knowledge
        </Link>
      </div>
      <p className="rounded-md border border-border bg-surface-muted px-4 py-3 text-sm">
        The facts your agents will answer from. All your agents share them.{" "}
        <strong className="font-medium">
          Agents don&apos;t use this knowledge yet;
        </strong>{" "}
        that part is still being built.
      </p>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-24 rounded-lg border border-border bg-surface"
          />
        }
      >
        <SourceList />
      </Suspense>
    </div>
  );
}

async function SourceList() {
  const sources = await listSources();
  if (sources.length === 0) {
    return (
      <EmptyState
        title="Nothing here yet"
        description="Start with the questions customers ask you most, then add your price list or a web page."
      />
    );
  }
  const reading = sources.some(
    ({ status }) => status === "queued" || status === "processing",
  );
  return (
    <>
      {reading && <RefreshWhileReading />}
      <ul className="flex flex-col gap-3">
        {sources.map((source) => (
          <li key={source.id}>
            <Card>
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <Link
                    href={`/dashboard/knowledge/${source.id}`}
                    className="truncate font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {source.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {typeLabels[source.type]}
                  </p>
                </div>
                <SourceStatusBadge status={source.status} />
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
