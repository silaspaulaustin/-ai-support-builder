import { useId, type ComponentPropsWithRef } from "react";

import { cn } from "@/lib/cn";

export type InputProps = Omit<ComponentPropsWithRef<"input">, "id"> & {
  /** Visible label. Required: placeholder text is not a substitute for a label. */
  label: string;
  /** Helper text shown under the field. */
  hint?: string;
  /** Error message. When set, the field is marked invalid and the message is announced. */
  error?: string;
  id?: string;
};

/**
 * A labelled text input. The label, hint and error are wired up with
 * `htmlFor`, `aria-describedby` and `aria-invalid`, so screen readers read
 * them together with the field.
 */
export function Input({
  label,
  hint,
  error,
  id,
  className,
  required,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="text-sm font-medium text-foreground">
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      <input
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "h-10 w-full rounded-md border bg-surface px-3 text-sm text-foreground placeholder:text-muted-foreground max-sm:h-11 max-sm:text-base",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error ? "border-danger" : "border-input-border",
        )}
        {...props}
      />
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
