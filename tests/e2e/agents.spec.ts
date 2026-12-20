import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { axeViolations, byLabel } from "./helpers";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

test.describe("agents", () => {
  test.skip(!url || !secret, "Needs Supabase settings (.env.local or CI).");

  test("create → edit → publish → copy old version → off/on → archive → restore", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const admin = createClient(url!, secret!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const runId = randomUUID().slice(0, 8);
    const email = `e2e-agents-${runId}@example.com`;
    const password = `pw-${randomUUID()}`;

    // Confirmed through the admin API, so no email is sent.
    const user = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (user.error) throw user.error;
    const orgId = randomUUID();

    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    try {
      const org = await admin.from("organizations").insert({
        id: orgId,
        name: "E2E Plumbing",
        industry: "home_services",
        onboarding_completed_at: new Date().toISOString(),
      });
      if (org.error) throw org.error;
      const member = await admin
        .from("memberships")
        .insert({ org_id: orgId, user_id: user.data.user.id, role: "owner" });
      if (member.error) throw member.error;

      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const status = (text: string) =>
        page.getByRole("status").filter({ hasText: text });

      await page.goto("/login?next=/dashboard/agents");
      await byLabel(page, "Email").fill(email);
      await byLabel(page, "Password").fill(password);
      await button("Log in").click();

      // Empty list → create from the template matching the industry.
      await expect(
        page.getByRole("heading", { name: "No agents yet" }),
      ).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
      await page.getByRole("link", { name: "New agent" }).click();
      const template = byLabel(page, /^Type of business/);
      await expect(template).toHaveValue("home_services");
      await expect(
        page.getByText(/assistant for E2E Plumbing, a home services company/),
      ).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);

      // An error keeps the chosen template.
      await template.selectOption("plumbing");
      await expect(
        page.getByText(/assistant for E2E Plumbing, a plumbing company/),
      ).toBeVisible();
      await byLabel(page, /^Agent name/).fill("");
      await button("Create agent").click();
      await expect(
        page.getByText("Enter a name for your agent."),
      ).toBeVisible();
      await expect(template).toHaveValue("plumbing");
      await byLabel(page, /^Agent name/).fill("Pipe helper");
      await button("Create agent").click();

      await expect(
        page.getByRole("heading", { level: 1, name: "Pipe helper" }),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/dashboard\/agents\/[0-9a-f-]{36}$/);
      const agentUrl = page.url();
      const greeting = byLabel(page, /^Greeting/);
      const tone = byLabel(page, /^Tone/);
      await expect(greeting).toHaveValue(/E2E Plumbing/);
      await expect(byLabel(page, /^Instructions/)).toHaveValue(
        /^You are the support assistant for E2E Plumbing, a plumbing company\./,
      );
      const originalGreeting = await greeting.inputValue();
      expect(await axeViolations(page)).toEqual([]);

      // A failed save keeps every edit and focuses the problem.
      await greeting.fill("");
      await tone.selectOption("concise");
      await button("Publish").click();
      await expect(page.getByText("Enter a greeting.")).toBeVisible();
      await expect(greeting).toBeFocused();
      await expect(tone).toHaveValue("concise");

      // Publish version 1, then change the draft.
      await greeting.fill(originalGreeting);
      await button("Publish").click();
      await expect(status("Published as version 1.")).toBeVisible();
      await expect(page.getByText("Live", { exact: true })).toBeVisible();

      await greeting.fill("A new greeting");
      await button("Save draft").click();
      await expect(status("Draft saved.")).toBeVisible();
      await expect(page.getByText("Unpublished changes")).toBeVisible();
      await page.reload();
      await expect(greeting).toHaveValue("A new greeting");
      await expect(tone).toHaveValue("concise");

      await button("Publish").click();
      await expect(status("Published as version 2.")).toBeVisible();
      await expect(page.getByText("Unpublished changes")).toHaveCount(0);

      // Copy version 1 back, replacing even unsaved edits.
      await greeting.fill("Unsaved edit");
      await button("Copy version 1 to draft").click();
      expect(await axeViolations(page)).toEqual([]);
      await button("Replace draft").click();
      await expect(greeting).toHaveValue(originalGreeting);
      await expect(page.getByText("Unpublished changes")).toBeVisible();

      // Off and on.
      await button("Turn off").click();
      await expect(status("Agent turned off.")).toBeVisible();
      await button("Turn on").click();
      await expect(status("Agent turned on.")).toBeVisible();

      // Archive → listed as archived, read-only → restore.
      await button("Archive").click();
      await button("Archive agent").click();
      await expect(page).toHaveURL(/\/dashboard\/agents$/);
      await expect(
        page.getByRole("heading", { name: "Archived" }),
      ).toBeVisible();
      await page.getByRole("link", { name: "Pipe helper" }).click();
      await expect(
        page.getByText("This agent is archived. Restore it to make changes."),
      ).toBeVisible();
      await expect(greeting).toBeDisabled();
      await expect(button("Publish")).toHaveCount(0);
      await button("Restore agent").click();
      await expect(greeting).toBeEnabled();

      // Someone else's (or a made-up) agent id shows "not found".
      await page.goto(agentUrl.replace(/[^/]+$/, randomUUID()));
      await expect(
        page.getByRole("heading", { name: "Agent not found" }),
      ).toBeVisible();

      expect(pageErrors).toEqual([]);
    } finally {
      const org = await admin.from("organizations").delete().eq("id", orgId);
      const deleted = await admin.auth.admin.deleteUser(user.data.user.id);
      if (org.error) throw org.error;
      if (deleted.error) throw deleted.error;
    }
  });
});
