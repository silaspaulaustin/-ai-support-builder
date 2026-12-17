/**
 * Tenant isolation: proves one business cannot see or change another's data.
 *
 * Runs against the REAL Supabase dev project (not a mock), using the same
 * publishable key the browser uses, so it exercises the actual RLS policies
 * and grants in supabase/migrations/.
 *
 * Setup: two throwaway users, each owning one org (A and B).
 * Then user A attempts every kind of cross-tenant access; each must fail.
 * Cleanup deletes everything created, even if a test fails.
 */
import { randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loadIntegrationEnv } from "./helpers/env";

const env = loadIntegrationEnv();

const noSession = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
} as const;

// Postgres "insufficient_privilege": the role has no GRANT for this action.
const PERMISSION_DENIED = "42501";

describe.skipIf(!env)("tenant isolation (live Supabase)", () => {
  // IMPORTANT: Vitest still runs this describe body when the suite is
  // skipped (to list the skipped tests), so nothing here may touch `env`.
  // Everything that needs the keys is set up in beforeAll, which is not run
  // for a skipped suite.
  let url: string;
  let publishableKey: string;
  let admin: SupabaseClient;

  const runId = randomUUID().slice(0, 8);
  const password = `T3st-${randomUUID()}`;
  const userIds: string[] = [];
  const orgIds: string[] = [];

  let clientA: SupabaseClient;
  let clientB: SupabaseClient;
  let userA: string;
  let userB: string;
  let orgA: string;
  let orgB: string;

  async function createSignedInUser(label: string) {
    const email = `isolation-${label}-${runId}@example.com`;
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: `Isolation ${label}` },
    });
    if (created.error) throw created.error;
    userIds.push(created.data.user.id);

    const client = createClient(url, publishableKey, noSession);
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
    return { client, userId: created.data.user.id };
  }

  async function createOrg(client: SupabaseClient, name: string) {
    const { data, error } = await client.rpc("create_organization", {
      org_name: name,
      org_industry: "other",
    });
    if (error) throw error;
    orgIds.push(data as string);
    return data as string;
  }

  beforeAll(async () => {
    if (!env) throw new Error("Unreachable: suite is skipped without env");
    url = env.NEXT_PUBLIC_SUPABASE_URL;
    publishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    admin = createClient(url, env.SUPABASE_SECRET_KEY, noSession);

    ({ client: clientA, userId: userA } = await createSignedInUser("a"));
    ({ client: clientB, userId: userB } = await createSignedInUser("b"));
    orgA = await createOrg(clientA, `Isolation Org A ${runId}`);
    orgB = await createOrg(clientB, `Isolation Org B ${runId}`);
  }, 60_000);

  afterAll(async () => {
    // Orgs first (cascades memberships), then users (cascades profiles).
    // Cleanup errors are reported, not ignored, so test data can't silently
    // pile up in the dev database.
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

    // Verify: nothing from this run remains.
    const leftoverOrgs = await admin
      .from("organizations")
      .select("id")
      .in("id", orgIds);
    const leftoverProfiles = await admin
      .from("profiles")
      .select("id")
      .in("id", userIds);
    expect(leftoverOrgs.data).toEqual([]);
    expect(leftoverProfiles.data).toEqual([]);
  }, 60_000);

  it("signup trigger created a profile for each user", async () => {
    const { data, error } = await admin
      .from("profiles")
      .select("id, full_name")
      .in("id", [userA, userB]);
    expect(error).toBeNull();
    expect(data).toHaveLength(2);
    expect(data?.find((p) => p.id === userA)?.full_name).toBe("Isolation a");
  });

  it("create_organization made the caller the owner", async () => {
    const { data, error } = await clientA.rpc("org_role", { org: orgA });
    expect(error).toBeNull();
    expect(data).toBe("owner");
  });

  it("A lists organizations and sees only its own", async () => {
    const { data, error } = await clientA.from("organizations").select("id");
    expect(error).toBeNull();
    expect(data?.map((o) => o.id)).toEqual([orgA]);
  });

  it("A cannot read B's organization by id", async () => {
    const { data, error } = await clientA
      .from("organizations")
      .select("id")
      .eq("id", orgB);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("A cannot see B's memberships", async () => {
    const { data, error } = await clientA
      .from("memberships")
      .select("org_id, user_id");
    expect(error).toBeNull();
    expect(data).toEqual([{ org_id: orgA, user_id: userA }]);
  });

  it("A cannot see B's profile", async () => {
    const { data, error } = await clientA.from("profiles").select("id");
    expect(error).toBeNull();
    expect(data?.map((p) => p.id)).toEqual([userA]);
  });

  it("org_role reports no role for A in B's org", async () => {
    const { data, error } = await clientA.rpc("org_role", { org: orgB });
    expect(error).toBeNull();
    expect(data).toBeNull();
  });

  it("A cannot rename B's organization", async () => {
    const { data, error } = await clientA
      .from("organizations")
      .update({ name: "hacked" })
      .eq("id", orgB)
      .select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]); // RLS matched zero rows

    const check = await admin
      .from("organizations")
      .select("name")
      .eq("id", orgB)
      .single();
    expect(check.data?.name).toBe(`Isolation Org B ${runId}`);
  });

  it("A cannot add itself to B's organization", async () => {
    const { error } = await clientA
      .from("memberships")
      .insert({ org_id: orgB, user_id: userA, role: "owner" });
    expect(error?.code).toBe(PERMISSION_DENIED);

    const { data } = await admin
      .from("memberships")
      .select("user_id")
      .eq("org_id", orgB);
    expect(data?.map((m) => m.user_id)).toEqual([userB]);
  });

  it("A cannot change its own plan (server-only column)", async () => {
    const { error } = await clientA
      .from("organizations")
      .update({ plan: "enterprise" })
      .eq("id", orgA);
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("A can rename its own organization (allowed path still works)", async () => {
    const { data, error } = await clientA
      .from("organizations")
      .update({ name: `Isolation Org A renamed ${runId}` })
      .eq("id", orgA)
      .select("name");
    expect(error).toBeNull();
    expect(data).toEqual([{ name: `Isolation Org A renamed ${runId}` }]);
  });

  it("A cannot read platform_admins", async () => {
    const { error } = await clientA.from("platform_admins").select("user_id");
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("signed-out visitors cannot read organizations", async () => {
    const anon = createClient(url, publishableKey, noSession);
    const { error } = await anon.from("organizations").select("id");
    expect(error?.code).toBe(PERMISSION_DENIED);
  });

  it("signed-out visitors cannot create organizations", async () => {
    const anon = createClient(url, publishableKey, noSession);
    const { error } = await anon.rpc("create_organization", {
      org_name: "anon org",
    });
    expect(error).not.toBeNull();
  });

  it("B is equally isolated from A", async () => {
    const { data } = await clientB.from("organizations").select("id");
    expect(data?.map((o) => o.id)).toEqual([orgB]);
  });
});
