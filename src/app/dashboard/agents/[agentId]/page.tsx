import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AgentAction } from "@/components/agents/agent-action";
import { AgentEditor } from "@/components/agents/agent-editor";
import { AgentStatusBadge } from "@/components/agents/agent-status-badge";
import { NotLiveNotice } from "@/components/agents/not-live-notice";
import { Badge } from "@/components/ui/badge";
import {
  restoreVersionAction,
  setAgentActiveAction,
  setAgentArchivedAction,
} from "@/lib/agents/actions";
import { sameAgentContent, TONES } from "@/lib/agents/config";
import { getAgent, type AgentDetail } from "@/lib/agents/queries";
import { requireOrganization } from "@/lib/org/current";

export const metadata: Metadata = { title: "Agent" };

type Props = PageProps<"/dashboard/agents/[agentId]">;

export default function AgentPage({ params }: Props) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link
        href="/dashboard/agents"
        className="w-fit text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        ← All agents
      </Link>
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-96 rounded-lg border border-border bg-surface"
          />
        }
      >
        <AgentDetails params={params} />
      </Suspense>
    </div>
  );
}

async function AgentDetails({ params }: { params: Props["params"] }) {
  const { agentId } = await params;
  const org = await requireOrganization();
  const agent = await getAgent(agentId);
  if (!agent) notFound();

  const canManage = org.role === "owner" || org.role === "admin";
  const live = agent.versions.find((v) => v.id === agent.publishedVersionId);
  const hasUnpublishedChanges =
    live !== undefined && !matchesDraft(agent, live);

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight break-words">
            {agent.name}
          </h1>
          <AgentStatusBadge status={agent.status} archived={agent.archived} />
          {hasUnpublishedChanges && !agent.archived && (
            <Badge tone="warning">Unpublished changes</Badge>
          )}
        </div>
        {canManage && (
          <div className="flex flex-wrap items-start gap-3">
            {!agent.archived && live && (
              <AgentAction
                action={setAgentActiveAction}
                fields={{
                  agentId: agent.id,
                  active: String(agent.status !== "published"),
                }}
                label={agent.status === "published" ? "Turn off" : "Turn on"}
              />
            )}
            {agent.archived ? (
              <AgentAction
                key="restore"
                action={setAgentArchivedAction}
                fields={{ agentId: agent.id, archived: "false" }}
                label="Restore agent"
              />
            ) : (
              <AgentAction
                key="archive"
                action={setAgentArchivedAction}
                fields={{ agentId: agent.id, archived: "true" }}
                label="Archive"
                confirm={{
                  title: "Archive this agent?",
                  description:
                    "It will be turned off and moved to your archived agents. Nothing is deleted, and you can restore it at any time.",
                  button: "Archive agent",
                }}
              />
            )}
          </div>
        )}
      </div>

      {agent.archived ? (
        <p className="rounded-md border border-border bg-surface-muted px-4 py-3 text-sm">
          This agent is archived. Restore it to make changes.
        </p>
      ) : (
        <NotLiveNotice />
      )}

      <AgentEditor
        agentId={agent.id}
        draft={{
          name: agent.name,
          description: agent.description,
          config: agent.config,
        }}
        readOnly={agent.archived || !canManage}
      />

      <Versions
        agent={agent}
        timezone={org.timezone}
        canRestore={canManage && !agent.archived}
      />
    </>
  );
}

function matchesDraft(
  agent: AgentDetail,
  version: AgentDetail["versions"][number],
): boolean {
  return (
    version.config !== null &&
    sameAgentContent(agent, { name: version.name, config: version.config })
  );
}

function Versions({
  agent,
  timezone,
  canRestore,
}: {
  agent: AgentDetail;
  timezone: string;
  canRestore: boolean;
}) {
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  });

  return (
    <section aria-labelledby="versions" className="flex flex-col gap-3">
      <h2 id="versions" className="text-lg font-semibold">
        Published versions
      </h2>
      {agent.versions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          None yet. Each time you publish, a copy is kept here.
        </p>
      ) : (
        <ol className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
          {agent.versions.map((v) => (
            <li key={v.id} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-medium">Version {v.version}</span>
                <time dateTime={v.createdAt} className="text-muted-foreground">
                  {date.format(new Date(v.createdAt))}
                </time>
                {v.id === agent.publishedVersionId && (
                  <Badge>
                    {agent.status === "published" ? "Live" : "Last live"}
                  </Badge>
                )}
              </div>
              {v.config && (
                <details className="text-sm">
                  <summary className="w-fit cursor-pointer text-primary focus-visible:outline-2 focus-visible:outline-ring">
                    View settings
                    <span className="sr-only"> of version {v.version}</span>
                  </summary>
                  <dl className="mt-3 flex flex-col gap-3">
                    <Setting name="Name" value={v.name} />
                    <Setting
                      name="Tone"
                      value={
                        TONES.find((t) => t.value === v.config?.tone)?.label ??
                        ""
                      }
                    />
                    <Setting name="Greeting" value={v.config.greeting} />
                    <Setting
                      name="Instructions"
                      value={v.config.instructions || "None"}
                    />
                    <Setting
                      name="Fallback message"
                      value={v.config.fallbackMessage}
                    />
                    <Setting
                      name="Hand-off words"
                      value={v.config.escalationKeywords.join(", ") || "None"}
                    />
                  </dl>
                </details>
              )}
              {canRestore && v.config && !matchesDraft(agent, v) && (
                <AgentAction
                  action={restoreVersionAction}
                  fields={{ agentId: agent.id, versionId: v.id }}
                  label="Copy to draft"
                  accessibleLabel={`Copy version ${v.version} to draft`}
                  confirm={{
                    title: `Copy version ${v.version} to your draft?`,
                    description:
                      "This replaces your current draft settings, including changes you haven't saved. The live version doesn't change until you publish.",
                    button: "Replace draft",
                  }}
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Setting({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="break-words whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
