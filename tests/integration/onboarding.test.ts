/**
 * Business setup (M3.2) against the REAL database, as real signed-in users.
 *
 * Runs the same queries as src/lib/org/current.ts and src/lib/org/actions.ts,
 * so it proves the database permits what onboarding needs and nothing more.
 * Cleanup deletes everything created, even if a test fails.
 */
import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "@/lib/supabase/database.types";

import { loadIntegrationEnv } from "./helpers/env";

const env = loadIntegrationEnv();

const noSession = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
} as const;

// Postgres "check_violation": a CHECK constraint rejected the value.
const CHECK_VIOLATION = "23514";

/** The exact query getCurrentOrganization() runs. */
function currentOrg(client: SupabaseClient<Database>, userId: string) {
  return client
    .from("memberships")
    .select(
      "role, created_at, organization:organizations!inner(id, name, industry, website_url, timezone, onboarding_completed_at)",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
}

describe.skipIf(!env)("business setup (live Supabase)", () => {
  // Nothing in this body may touch `env`: Vitest runs it even when skipped.
  let admin: SupabaseClient<Database>;
  let url: string;
  let publishableKey: string;

  const runId = randomUUID().slice(0, 8);
  const password = `T3st-${randomUUID()}`;
  const userIds: string[] = [];
  const orgIds: string[] = [];

  let owner: { client: SupabaseClient<Database>; userId: string };
  let outsider: { client: SupabaseClient<Database>; userId: string };
  let orgId: string;

  async function signedInUser(label: string) {
    const email = `onboarding-${label}-${runId}@example.com`;
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    userIds.push(created.data.user.id);
    const client = createClient<Database>(url, publishableKey, noSession);
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    return { client, userId: created.data.user.id };
  }

  beforeAll(async () => {
    if (!env) throw new Error("Unreachable: suite is skipped without env");
    url = env.NEXT_PUBLIC_SUPABASE_URL;
    publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    admin = createClient<Database>(url, env.SUPABASE_SECRET_KEY, noSession);
    owner = await signedInUser("owner");
    outsider = await signedInUser("outsider");
  }, 60_000);

  afterAll(async () => {
    if (orgIds.length > 0) {
      const { error } = await admin
        .from("organizations")
        .delete()
        .in("id", orgIds);
      if (error) throw error;
    }
    for (const id of userIds) {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
    }
    const leftover = await admin
      .from("organizations")
      .select("id")
      .in("id", orgIds);
    expect(leftover.data).toEqual([]);
  }, 60_000);

  it("a new user has no business yet", async () => {
    const { data, error } = await currentOrg(owner.client, owner.userId);
    expect(error).toBeNull();
    expect(data).toBeNull();
  });

  it("creates the business with the caller as owner", async () => {
    const { data, error } = await owner.client.rpc("create_organization", {
      org_name: `Onboarding Co ${runId}`,
      org_industry: "home_services",
    });
    expect(error).toBeNull();
    orgId = data as string;
    orgIds.push(orgId);

    const current = await currentOrg(owner.client, owner.userId);
    expect(current.data?.role).toBe("owner");
    expect(current.data?.organization.onboarding_completed_at).toBeNull();
  });

  it("the owner can finish setup (website, time zone, completed)", async () => {
    const { data, error } = await owner.client
      .from("organizations")
      .update({
        name: `Onboarding Co ${runId}`,
        industry: "home_services",
        website_url: "https://example.com/",
        timezone: "Africa/Lagos",
        onboarding_completed_at: new Date().toISOString(),
      })
      .eq("id", orgId)
      .select("id");
    expect(error).toBeNull();
    expect(data).toHaveLength(1);

    const current = await currentOrg(owner.client, owner.userId);
    expect(current.data?.organization).toMatchObject({
      id: orgId,
      website_url: "https://example.com/",
      timezone: "Africa/Lagos",
    });
    expect(current.data?.organization.onboarding_completed_at).not.toBeNull();
  });

  it("another user's update changes 0 rows (detected by the action)", async () => {
    const { data, error } = await outsider.client
      .from("organizations")
      .update({ website_url: "https://evil.example/" })
      .eq("id", orgId)
      .select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]);

    const check = await admin
      .from("organizations")
      .select("website_url")
      .eq("id", orgId)
      .single();
    expect(check.data?.website_url).toBe("https://example.com/");
  });

  it("the other user still sees no business of their own", async () => {
    const { data } = await currentOrg(outsider.client, outsider.userId);
    expect(data).toBeNull();
  });

  it("the database rejects an unknown industry", async () => {
    const { error } = await owner.client
      .from("organizations")
      .update({ industry: "casino" })
      .eq("id", orgId);
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("the database rejects a name over 120 characters", async () => {
    const { error } = await owner.client
      .from("organizations")
      .update({ name: "a".repeat(121) })
      .eq("id", orgId);
    expect(error?.code).toBe(CHECK_VIOLATION);
  });

  it("a soft-deleted business disappears for its owner", async () => {
    const del = await admin
      .from("organizations")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", orgId);
    expect(del.error).toBeNull();

    const { data } = await currentOrg(owner.client, owner.userId);
    expect(data).toBeNull();
  });
});
