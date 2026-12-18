/** What the onboarding Server Action returns to the form. */
export type OnboardingFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Echoed back so the form keeps what the user typed after an error. */
  values?: { name?: string; industry?: string; websiteUrl?: string };
};

export const initialOnboardingFormState: OnboardingFormState = {};
