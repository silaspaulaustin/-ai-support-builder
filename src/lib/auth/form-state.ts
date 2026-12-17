/** What an auth Server Action returns to its form when it doesn't redirect. */
export type AuthFormState = {
  /** A message for the whole form (shown at the top). */
  error?: string;
  /** Per-field messages, keyed by input name. */
  fieldErrors?: Record<string, string>;
  /** Safe values to put back in the form after an error (never passwords). */
  values?: { email?: string; fullName?: string };
};

export const initialAuthFormState: AuthFormState = {};
