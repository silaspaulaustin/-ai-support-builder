import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * A message at the top of a form. `error` uses role="alert" (announced
 * immediately by screen readers); `info` uses role="status" (announced
 * politely).
 */
export function FormAlert({
  tone,
  children,
}: {
  tone: "error" | "info";
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-4 py-3 text-sm",
        tone === "error"
          ? "border-l-4 border-danger bg-surface text-foreground"
          : "border-border bg-surface-muted text-foreground",
      )}
    >
      {children}
    </div>
  );
}
