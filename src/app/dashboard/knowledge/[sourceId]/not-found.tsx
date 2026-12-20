import Link from "next/link";

import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function SourceNotFound() {
  return (
    <EmptyState
      title="Not found"
      description="It may have been deleted, or the link may be wrong."
      action={
        <Link href="/dashboard/knowledge" className={buttonClasses()}>
          See your knowledge
        </Link>
      }
    />
  );
}
