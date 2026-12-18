"use server";

/**
 * Business (organization) Server Actions. Like every Server Action these are
 * public HTTP endpoints: each one checks the user and validates input on the
 * server. Database permissions (RLS + column grants) are the second line of
 * defence.
 */
import type { PostgrestError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/session";
import { fieldErrors } from "@/lib/auth/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { getCurrentOrganization } from "./current";
import type { OnboardingFormState } from "./form-state";
import { onboardingSchema } from "./validation";

const GENERIC_ERROR = "We couldn't save your business. Please try again.";

/** Log enough to debug, never the user's input. */
function logOrgError(step: string, error: PostgrestError) {
  console.error(`[org:onboarding:${step}]`, {
    code: error.code,
    name: error.name,
  });
}

export async function completeOnboardingAction(
  _prev: OnboardingFormState,
  formData: FormData,
): Promise<OnboardingFormState> {
  await requireUser();

  const raw = {
    name: String(formData.get("name") ?? ""),
    industry: String(formData.get("industry") ?? ""),
    websiteUrl: String(formData.get("websiteUrl") ?? ""),
  };
  const parsed = onboardingSchema.safeParse({
    ...raw,
    timezone: String(formData.get("timezone") ?? ""),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrors(parsed.error), values: raw };
  }
  const input = parsed.data;

  const existing = await getCurrentOrganization();
  if (existing?.onboardingCompleted) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();

  // Reuse a business left half-created by an earlier failed attempt, so a
  // retry never creates a duplicate.
  let orgId = existing?.id;
  if (!orgId) {
    // The only way users can create a business: this database function
    // creates it AND makes the caller its owner in one transaction.
    const { data, error } = await supabase.rpc("create_organization", {
      org_name: input.name,
      org_industry: input.industry,
    });
    if (error || !data) {
      if (error?.message === "Organization limit reached") {
        return {
          error: "This account has reached its limit of businesses.",
          values: raw,
        };
      }
      if (error) logOrgError("create", error);
      return { error: GENERIC_ERROR, values: raw };
    }
    orgId = data;
  }

  // Finish setup. The database only lets owners/admins change these
  // columns; `.select()` returns the updated row so a silently blocked
  // update (0 rows) is caught instead of treated as success.
  const { data: updated, error: updateError } = await supabase
    .from("organizations")
    .update({
      name: input.name,
      industry: input.industry,
      website_url: input.websiteUrl,
      timezone: input.timezone,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", orgId)
    .select("id");

  if (updateError || updated?.length !== 1) {
    if (updateError) logOrgError("update", updateError);
    else console.error("[org:onboarding:update]", { rows: updated?.length });
    return { error: GENERIC_ERROR, values: raw };
  }

  redirect("/dashboard");
}
