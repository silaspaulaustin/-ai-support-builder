import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Empty dashboard" };

/** Example of how a first-run dashboard page looks before any data exists. */
export default function EmptyDashboardPreview() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Agents</h1>
        <p className="text-muted-foreground">
          Agents answer your customers using your business information.
        </p>
      </div>
      <EmptyState
        icon={
          <svg
            viewBox="0 0 24 24"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M12 3v3M5 9h14v10H5zM9 14h.01M15 14h.01" />
          </svg>
        }
        title="No agents yet"
        description="Create your first support agent. It takes about five minutes and you can test it before customers see it."
        action={<Button>Create agent</Button>}
      />
    </div>
  );
}
