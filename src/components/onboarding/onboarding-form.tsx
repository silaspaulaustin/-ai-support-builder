"use client";

import { useEffect, useRef } from "react";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useFormAction } from "@/lib/forms/use-form-action";
import { completeOnboardingAction } from "@/lib/org/actions";
import {
  initialOnboardingFormState,
  type OnboardingFormState,
} from "@/lib/org/form-state";
import { INDUSTRIES, ORG_NAME_MAX } from "@/lib/org/validation";

/**
 * Business setup form. Posts to a Server Action, which validates everything
 * again on the server. Works before JavaScript loads (time zone then falls
 * back to UTC on the server).
 */
export function OnboardingForm({
  defaults,
}: {
  /** Prefill from a business left half-created by an earlier attempt. */
  defaults?: { name?: string; industry?: string };
}) {
  const { state, formProps, pending } = useFormAction(
    completeOnboardingAction,
    initialOnboardingFormState,
  );
  const timezoneRef = useRef<HTMLInputElement>(null);

  // Read the browser's time zone after mount (it isn't known on the server,
  // so reading it during render would cause a hydration mismatch).
  useEffect(() => {
    if (timezoneRef.current) {
      timezoneRef.current.value =
        Intl.DateTimeFormat().resolvedOptions().timeZone;
    }
  });

  const values: OnboardingFormState["values"] & object =
    state.values ?? defaults ?? {};

  return (
    <form {...formProps} className="flex flex-col gap-4">
      {state.error && <FormAlert tone="error">{state.error}</FormAlert>}
      <input ref={timezoneRef} type="hidden" name="timezone" defaultValue="" />
      <Input
        label="Business name"
        name="name"
        autoComplete="organization"
        required
        maxLength={ORG_NAME_MAX}
        defaultValue={values.name}
        error={state.fieldErrors?.name}
      />
      <Select
        label="Industry"
        name="industry"
        required
        defaultValue={values.industry ?? ""}
        error={state.fieldErrors?.industry}
      >
        <option value="" disabled>
          Choose your industry
        </option>
        {INDUSTRIES.map((industry) => (
          <option key={industry.value} value={industry.value}>
            {industry.label}
          </option>
        ))}
      </Select>
      <Input
        label="Website (optional)"
        name="websiteUrl"
        inputMode="url"
        autoComplete="url"
        placeholder="example.com"
        hint="Later, your AI agent can learn from this site."
        defaultValue={values.websiteUrl}
        error={state.fieldErrors?.websiteUrl}
      />
      <Button type="submit" loading={pending} className="w-full">
        Continue to dashboard
      </Button>
    </form>
  );
}
