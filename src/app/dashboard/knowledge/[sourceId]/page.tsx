import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { ActionButton } from "@/components/forms/action-button";
import {
  RefreshWhileReading,
  SourceStatusBadge,
} from "@/components/knowledge/source-status";
import { TextSourceForm } from "@/components/knowledge/text-source-form";
import { deleteSourceAction, readAgainAction } from "@/lib/knowledge/actions";
import { getSource } from "@/lib/knowledge/queries";
import { requireOrganization } from "@/lib/org/current";

export const metadata: Metadata = { title: "Knowledge" };

type Props = PageProps<"/dashboard/knowledge/[sourceId]">;

export default function SourcePage({ params }: Props) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link
        href="/dashboard/knowledge"
        className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        ← All knowledge
      </Link>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-96 rounded-lg border border-border bg-surface"
          />
        }
      >
        <SourceDetails params={params} />
      </Suspense>
    </div>
  );
}

async function SourceDetails({ params }: { params: Props["params"] }) {
  const { sourceId } = await params;
  const org = await requireOrganization();
  const source = await getSource(sourceId);
  if (!source) notFound();

  const canManage = org.role === "owner" || org.role === "admin";
  const { status, type } = source;
  const reading = status === "queued" || status === "processing";
  const canReadAgain =
    status === "failed" || (type === "url" && status === "ready");

  return (
    <>
      {reading && <RefreshWhileReading />}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words">
            {source.title}
          </h1>
          <SourceStatusBadge status={status} />
        </div>
        {source.url && (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="w-fit max-w-full truncate text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            {source.url}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
        {type === "url" && status === "ready" && source.lastProcessedAt && (
          <p className="text-sm text-muted-foreground">
            Last read{" "}
            <time dateTime={source.lastProcessedAt}>
              {new Intl.DateTimeFormat("en", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: org.timezone,
              }).format(new Date(source.lastProcessedAt))}
            </time>
            . Changes to the page are only picked up when you read it again.
          </p>
        )}
        {canManage && (
          <div className="flex flex-wrap items-start gap-3">
            {canReadAgain && (
              <ActionButton
                action={readAgainAction}
                fields={{ sourceId: source.id }}
                label={status === "failed" ? "Try again" : "Read again"}
              />
            )}
            <ActionButton
              action={deleteSourceAction}
              fields={{ sourceId: source.id }}
              label="Delete"
              confirm={{
                title: "Delete this permanently?",
                description:
                  "The text and any uploaded file are deleted for good. This can't be undone.",
                button: "Delete permanently",
                variant: "danger",
              }}
            />
          </div>
        )}
      </div>

      {status === "failed" && (
        <FormAlert tone="error">{source.errorMessage}</FormAlert>
      )}
      {status === "uploading" && (
        <p className="text-sm">
          This upload hasn&apos;t finished. If you closed the page while it was
          uploading, delete this and upload the file again.
        </p>
      )}

      {type === "faq" || type === "text" ? (
        <TextSourceForm
          type={type}
          source={{
            id: source.id,
            title: source.title,
            content: source.content ?? "",
          }}
          readOnly={!canManage}
        />
      ) : (
        source.content && (
          <section aria-labelledby="content" className="flex flex-col gap-3">
            <h2 id="content" className="text-lg font-semibold">
              {status === "ready" ? "Text we read" : "Text from the last time"}
            </h2>
            {/* A read-only field scrolls with the keyboard on its own. */}
            <textarea
              readOnly
              aria-labelledby="content"
              rows={20}
              value={source.content}
              className="w-full rounded-lg border border-border bg-surface p-4 text-sm focus-visible:outline-2 focus-visible:outline-ring"
            />
          </section>
        )
      )}
    </>
  );
}
