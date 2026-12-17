import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export type EmptyStateProps = {
  /** Decorative icon. It is hidden from screen readers. */
  icon?: ReactNode;
  title: string;
  /** One or two sentences: why it is empty and what to do next. */
  description?: string;
  /** Usually one primary <Button> that fixes the empty state. */
  action?: ReactNode;
  /** Heading level, so the empty state fits the page's heading order. */
  headingLevel?: "h2" | "h3";
  className?: string;
};

/**
 * Shown when a list or page has no data yet. Every empty screen should tell
 * the owner what will appear here and give them the next step.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel: Heading = "h2",
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border px-6 py-12 text-center",
        className,
      )}
    >
      {icon && (
        <div
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground"
        >
          {icon}
        </div>
      )}
      <Heading className="text-base font-semibold">{title}</Heading>
      {description && (
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
