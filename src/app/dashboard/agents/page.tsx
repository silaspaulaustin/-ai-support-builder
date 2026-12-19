import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AgentStatusBadge } from "@/components/agents/agent-status-badge";
import { NotLiveNotice } from "@/components/agents/not-live-notice";
import { buttonClasses } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listAgents, type AgentSummary } from "@/lib/agents/queries";

export const metadata: Metadata = { title: "Agents" };

export default function AgentsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Agents</h1>
        <Link href="/dashboard/agents/new" className={buttonClasses()}>
          New agent
        </Link>
      </div>
      <NotLiveNotice />
      <Suspense
        fallback={
          <div
            aria-hidden="true"
            className="h-24 rounded-lg border border-border bg-surface"
          />
        }
      >
        <AgentLists />
      </Suspense>
    </div>
  );
}

async function AgentLists() {
  const agents = await listAgents();
  const current = agents.filter((agent) => !agent.archived);
  const archived = agents.filter((agent) => agent.archived);

  return (
    <div className="flex flex-col gap-8">
      {current.length > 0 ? (
        <AgentList agents={current} />
      ) : (
        <EmptyState
          title="No agents yet"
          description="Create your first agent from a template, then make it your own."
        />
      )}
      {archived.length > 0 && (
        <section aria-labelledby="archived" className="flex flex-col gap-3">
          <h2 id="archived" className="text-lg font-semibold">
            Archived
          </h2>
          <AgentList agents={archived} />
        </section>
      )}
    </div>
  );
}

function AgentList({ agents }: { agents: AgentSummary[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {agents.map((agent) => (
        <li key={agent.id}>
          <Card>
            <CardContent className="flex items-center justify-between gap-4 p-4">
              <div className="flex min-w-0 flex-col gap-1">
                <Link
                  href={`/dashboard/agents/${agent.id}`}
                  className="truncate font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {agent.name}
                </Link>
                {agent.description && (
                  <p className="truncate text-sm text-muted-foreground">
                    {agent.description}
                  </p>
                )}
              </div>
              <AgentStatusBadge
                status={agent.status}
                archived={agent.archived}
              />
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
