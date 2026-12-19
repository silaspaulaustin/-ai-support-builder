import { Badge } from "@/components/ui/badge";
import type { AgentStatus } from "@/lib/agents/queries";

const labels = {
  draft: { text: "Draft", tone: "neutral" },
  published: { text: "Published", tone: "success" },
  inactive: { text: "Turned off", tone: "neutral" },
} as const;

export function AgentStatusBadge({
  status,
  archived,
}: {
  status: AgentStatus;
  archived: boolean;
}) {
  if (archived) return <Badge>Archived</Badge>;
  const { text, tone } = labels[status];
  return <Badge tone={tone}>{text}</Badge>;
}
