/** What most dashboard Server Actions return to their forms. */
export type FormState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
};

export const initialFormState: FormState = {};
