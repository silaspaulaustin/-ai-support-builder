import type { ReactNode } from "react";

/** Small label used on the preview pages only (not yet a design-system component). */
export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
      {children}
    </span>
  );
}
