import Link from "next/link";

import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function AgentNotFound() {
  return (
    <EmptyState
      title="Agent not found"
      description="It may belong to another account, or the link may be wrong."
      action={
        <Link href="/dashboard/agents" className={buttonClasses()}>
          See your agents
        </Link>
      }
    />
  );
}
