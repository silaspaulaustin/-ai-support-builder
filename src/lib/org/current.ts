import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { requireUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type MemberRole = "owner" | "admin" | "agent" | "viewer";

export type CurrentOrganization = {
  id: string;
  name: string;
  industry: string | null;
  websiteUrl: string | null;
  timezone: string;
  role: MemberRole;
  onboardingCompleted: boolean;
};

/**
 * The signed-in user's business, or null if they haven't created one.
 *
 * MVP rule (D-015): one business per account in the app. The database
 * allows more (cap of 10), so if several exist we use the oldest; a business
 * switcher arrives with team features (Phase 4).
 *
 * Runs as the user, so Row Level Security decides what is visible:
 * soft-deleted businesses and other people's businesses never come back.
 */
export const getCurrentOrganization = cache(
  async (): Promise<CurrentOrganization | null> => {
    const user = await requireUser();
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("memberships")
      .select(
        "role, created_at, organization:organizations!inner(id, name, industry, website_url, timezone, onboarding_completed_at)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      // Fail closed and loudly: a database error must not look like
      // "no business yet" (which would send the user to set up a new one).
      console.error("[org:getCurrent]", { code: error.code });
      throw new Error("Could not load your business.");
    }
    if (!data) return null;

    const org = data.organization;
    return {
      id: org.id,
      name: org.name,
      industry: org.industry,
      websiteUrl: org.website_url,
      timezone: org.timezone,
      role: data.role as MemberRole,
      onboardingCompleted: org.onboarding_completed_at !== null,
    };
  },
);

/**
 * For pages that need a fully set-up business (the dashboard). Sends
 * signed-out users to login (via requireUser) and users who haven't finished
 * setup to /onboarding.
 */
export async function requireOrganization(): Promise<CurrentOrganization> {
  const org = await getCurrentOrganization();
  if (!org || !org.onboardingCompleted) redirect("/onboarding");
  return org;
}
