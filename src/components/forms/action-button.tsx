"use client";

import { useState } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button, type ButtonVariant } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { initialFormState, type FormState } from "@/lib/forms/form-state";
import { useFormAction } from "@/lib/forms/use-form-action";

/**
 * A button that runs one Server Action and shows the result.
 * With `confirm`, it asks first in a dialog.
 */
export function ActionButton({
  action,
  fields,
  label,
  accessibleLabel,
  variant = "secondary",
  confirm,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  /** Hidden values sent with the form. */
  fields: Record<string, string>;
  label: string;
  /** Use when several buttons on the page share the same visible label. */
  accessibleLabel?: string;
  variant?: ButtonVariant;
  confirm?: {
    title: string;
    description: string;
    button: string;
    variant?: ButtonVariant;
  };
}) {
  const { state, formProps, pending } = useFormAction(action, initialFormState);
  const [open, setOpen] = useState(false);

  const hidden = Object.entries(fields).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));

  return (
    <div className="flex flex-col items-start gap-2">
      {confirm ? (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              variant={variant}
              size="sm"
              loading={pending}
              aria-label={accessibleLabel}
            >
              {label}
            </Button>
          </DialogTrigger>
          <DialogContent
            title={confirm.title}
            description={confirm.description}
          >
            <form
              {...formProps}
              onSubmit={(event) => {
                formProps.onSubmit(event);
                // Any error is shown beside the button, not in the dialog.
                setOpen(false);
              }}
            >
              {hidden}
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Cancel</Button>
                </DialogClose>
                <Button type="submit" variant={confirm.variant}>
                  {confirm.button}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : (
        <form {...formProps}>
          {hidden}
          <Button
            type="submit"
            variant={variant}
            size="sm"
            loading={pending}
            aria-label={accessibleLabel}
          >
            {label}
          </Button>
        </form>
      )}
      {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
      {state.success && <FormAlert tone="info">{state.success}</FormAlert>}
    </div>
  );
}
