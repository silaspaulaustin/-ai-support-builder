"use client";

import {
  startTransition,
  useActionState,
  type ComponentProps,
  type SubmitEvent,
} from "react";

/**
 * `useActionState` for forms whose input must survive an error.
 *
 * React clears a form after its action runs, even when the action returned a
 * validation error. Submitting from `onSubmit` instead keeps what the user
 * typed. `action` is still set, so the form also works before JavaScript
 * loads.
 *
 *   const { state, formProps, pending } = useFormAction(saveAction, initial);
 *   <form {...formProps}>
 */
export function useFormAction<State>(
  serverAction: (prev: State, formData: FormData) => Promise<State>,
  initialState: Awaited<State>,
) {
  const [state, action, pending] = useActionState(serverAction, initialState);

  const formProps = {
    action,
    noValidate: true,
    onSubmit(event: SubmitEvent<HTMLFormElement>) {
      event.preventDefault();
      // Including the submitter keeps the clicked button's name/value
      // (e.g. Save draft vs Publish).
      const formData = new FormData(
        event.currentTarget,
        event.nativeEvent.submitter,
      );
      startTransition(() => action(formData));
    },
  } satisfies ComponentProps<"form">;

  return { state, formProps, pending };
}
