import { useId, type ComponentPropsWithRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export type SelectProps = Omit<ComponentPropsWithRef<"select">, "id"> & {
  /** Visible label. */
  label: string;
  hint?: string;
  /** Error message. When set, the field is marked invalid and the message is announced. */
  error?: string;
  id?: string;
  children: ReactNode;
};

/**
 * A labelled dropdown using the browser's native <select>, which works with
 * keyboards, screen readers and phone pickers out of the box. Wired up the
 * same way as <Input> (label, hint, error).
 */
export function Select({
  label,
  hint,
  error,
  id,
  className,
  required,
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const hintId = hint ? `${selectId}-hint` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={selectId} className="text-sm font-medium text-foreground">
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      <select
        id={selectId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-10 w-full rounded-md border bg-surface px-3 text-sm text-foreground max-sm:h-11 max-sm:text-base",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error ? "border-danger" : "border-input-border",
        )}
        {...props}
      >
        {children}
      </select>
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
