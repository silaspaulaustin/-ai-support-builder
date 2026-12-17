import type { ComponentPropsWithRef } from "react";

import { cn } from "@/lib/cn";

/**
 * A plain, semantic HTML table. Wide tables scroll sideways inside their
 * container on small screens instead of breaking the page layout.
 * Always give the table a <TableCaption> (it can be visually hidden with
 * `className="sr-only"`) so screen-reader users know what it lists.
 */
export function Table({ className, ...props }: ComponentPropsWithRef<"table">) {
  return (
    <div className="w-full overflow-x-auto rounded-lg border border-border">
      <table
        className={cn("w-full caption-bottom text-left text-sm", className)}
        {...props}
      />
    </div>
  );
}

export function TableCaption({
  className,
  ...props
}: ComponentPropsWithRef<"caption">) {
  return (
    <caption
      className={cn("px-4 py-3 text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export function TableHeader({
  className,
  ...props
}: ComponentPropsWithRef<"thead">) {
  return <thead className={cn("bg-surface-muted", className)} {...props} />;
}

export function TableBody({
  className,
  ...props
}: ComponentPropsWithRef<"tbody">) {
  return (
    <tbody
      className={cn("divide-y divide-border bg-surface", className)}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: ComponentPropsWithRef<"tr">) {
  return <tr className={cn("hover:bg-surface-muted", className)} {...props} />;
}

/** Column header. `scope="col"` is set by default so cells are announced with their column. */
export function TableHead({
  className,
  scope = "col",
  ...props
}: ComponentPropsWithRef<"th">) {
  return (
    <th
      scope={scope}
      className={cn(
        "h-10 border-b border-border px-4 font-medium whitespace-nowrap text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({
  className,
  ...props
}: ComponentPropsWithRef<"td">) {
  return <td className={cn("px-4 py-3 align-middle", className)} {...props} />;
}
