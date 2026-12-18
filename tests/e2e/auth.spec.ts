import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Locally, Supabase settings come from .env.local; in CI they are exported
// by the workflow (temporary Supabase).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const axePath = resolve("node_modules/axe-core/axe.min.js");

async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    // @ts-expect-error axe is injected onto window by the script above.
    const results = await window.axe.run(document);
    return (results.violations as Array<{ id: string; help: string }>).map(
      (v) => `${v.id}: ${v.help}`,
    );
  });
}

// Next.js 16 keeps recently visited pages mounted but HIDDEN (React
// <Activity>) after client-side navigation, so earlier pages' fields are
// still in the DOM. Users only see the visible page; tests must too.
// (getByRole already ignores hidden elements; label/test-id lookups don't.)
const byLabel = (page: Page, label: string | RegExp) =>
  page.getByLabel(label).filter({ visible: true });
const byTestId = (page: Page, id: string) =>
  page.getByTestId(id).filter({ visible: true });
const visibleForm = (page: Page) =>
  page.locator("form").filter({ visible: true });

// Required fields render "Label *" (the asterisk is aria-hidden but still
// part of the label's text), so match the label's start, not the exact text.
// "Confirm new password" doesn't start with "New", so this stays unique.
const newPasswordField = (page: Page) => byLabel(page, /^New password/);
const confirmPasswordField = (page: Page) =>
  byLabel(page, /^Confirm new password/);

// ---------------------------------------------------------------------------
// Safe anywhere: these never cause Supabase to send an email.
// ---------------------------------------------------------------------------

test("reset page refuses to change a password without a valid reset link", async ({
  page,
}) => {
  await page.goto("/reset-password");
  await newPasswordField(page).fill("brand new password 1");
  await confirmPasswordField(page).fill("brand new password 1");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(visibleForm(page).getByRole("alert")).toContainText(
    "Your reset link has expired or was opened in a different browser",
  );
  await expect(page).toHaveURL(/\/reset-password$/);

  // Navigate client-side (links, no reload) to /login. Next.js keeps the
  // reset page mounted but hidden, so its password fields stay in the DOM.
  await page.getByRole("link", { name: "Request a new link" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByRole("link", { name: "Back to log in" }).click();
  await expect(page).toHaveURL(/\/login$/);
  // Regression check (CI failure 2026-12-17): only the visible login field.
  await expect(byLabel(page, "Password")).toHaveCount(1);
  await byLabel(page, "Password").fill("x");
});

test("signed-out visitors are sent from the dashboard to login", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Log in" }),
  ).toBeVisible();
});

test("signed-out visitors are sent from business setup to login", async ({
  page,
}) => {
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/login\?next=%2Fonboarding$/);
});

/** Fills and submits the business setup form. */
async function completeOnboarding(page: Page, businessName: string) {
  await expect(page).toHaveURL(/\/onboarding$/);
  await byLabel(page, /^Business name/).fill(businessName);
  await byLabel(page, /^Industry/).selectOption("home_services");
  await byLabel(page, /^Website/).fill("example.com");
  await page.getByRole("button", { name: "Continue to dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("sign-up shows field errors for invalid input", async ({ page }) => {
  await page.goto("/signup");
  await byLabel(page, "Work email").fill("not-an-email");
  await byLabel(page, "Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  // The typed email is kept; the password is never sent back to the page.
  await expect(byLabel(page, "Work email")).toHaveValue("not-an-email");
  await expect(byLabel(page, "Password")).toHaveValue("");
});

test("login with unknown credentials shows a generic error", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByLabel("Email")
    .fill(`nobody-${randomUUID().slice(0, 8)}@example.com`);
  await byLabel(page, "Password").fill("definitely-wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(visibleForm(page).getByRole("alert")).toHaveText(
    "Incorrect email or password.",
  );
});

test("an invalid email link explains what to do", async ({ page }) => {
  await page.goto("/auth/confirm?code=not-a-real-code&next=%2Fdashboard");
  await expect(page).toHaveURL(/\/login\?error=confirm_link$/);
  await expect(visibleForm(page).getByRole("alert")).toContainText(
    "couldn't sign you in from that link",
  );
});

for (const path of ["/signup", "/login", "/forgot-password", "/check-email"]) {
  test(`${path} has no accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
}

// ---------------------------------------------------------------------------
// Signed-in dashboard. The user is created already-confirmed through the
// admin API, so NO email is sent: safe against the hosted dev project too.
// Added after a manual test found a dashboard-only bug no test reached.
// ---------------------------------------------------------------------------

test.describe("signed-in dashboard", () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  test.skip(!url || !secret, "Needs Supabase settings (.env.local or CI).");

  test("new user: log in → set up business → dashboard → sign out", async ({
    page,
  }) => {
    const admin = createClient(url!, secret!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const email = `e2e-dash-${randomUUID().slice(0, 8)}@example.com`;
    const password = `pw-${randomUUID()}`;
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error) throw created.error;

    // Fail on any server or browser error, not only on assertions.
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    try {
      await page.goto("/login");
      await byLabel(page, "Email").fill(email);
      await byLabel(page, "Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();

      // No business yet → the dashboard sends the user to setup.
      await expect(page).toHaveURL(/\/onboarding$/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Set up your business" }),
      ).toBeVisible();
      await expect(byLabel(page, /^Business name/)).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);

      // Empty submit → a message next to each required field.
      await page.getByRole("button", { name: "Continue to dashboard" }).click();
      await expect(
        page.getByText("Enter your business name.", { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Choose your industry.", { exact: true }),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/onboarding$/);

      const businessName = `E2E Plumbing ${randomUUID().slice(0, 6)}`;
      await completeOnboarding(page, businessName);

      await expect(
        page.getByRole("heading", { level: 1, name: "Overview" }),
      ).toBeVisible();
      await expect(byTestId(page, "signed-in-as")).toHaveText(email);
      await expect(byTestId(page, "business-name")).toHaveText(businessName);
      await expect(byTestId(page, "business-industry")).toHaveText(
        /^Home services/,
      );
      await expect(byTestId(page, "business-website")).toContainText(
        "https://example.com/",
      );
      await expect(page.getByText("Coming next").first()).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);

      // Reload: the session survives and the page still renders.
      await page.reload();
      await expect(byTestId(page, "business-name")).toHaveText(businessName);

      // Setup can't be repeated once done.
      await page.goto("/onboarding");
      await expect(page).toHaveURL(/\/dashboard$/);

      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL(/\/login\?signedOut=1$/);
      expect(pageErrors).toEqual([]);
    } finally {
      // Delete the test business first: deleting the user removes the
      // membership but would leave the business behind.
      const userId = created.data.user.id;
      const memberships = await admin
        .from("memberships")
        .select("org_id")
        .eq("user_id", userId);
      if (memberships.error) throw memberships.error;
      const orgIds = memberships.data.map((m) => m.org_id as string);
      if (orgIds.length > 0) {
        const { error } = await admin
          .from("organizations")
          .delete()
          .in("id", orgIds);
        if (error) throw error;
      }
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    }
  });
});

// ---------------------------------------------------------------------------
// Full email journey. Needs the temporary Supabase + Mailpit test inbox that
// CI starts (MAILPIT_URL). Never run against the hosted dev project: test
// sign-ups would send real emails to fake addresses.
// ---------------------------------------------------------------------------

const MAILPIT_URL = process.env.MAILPIT_URL;

type MailpitList = { messages?: Array<{ ID: string; Subject: string }> };
type MailpitMessage = { HTML: string };

/** Polls the test inbox for the newest matching email and returns its link. */
async function emailLink(to: string, subject: RegExp): Promise<string> {
  const query = encodeURIComponent(`to:"${to}"`);
  for (let attempt = 0; attempt < 40; attempt++) {
    const list = (await (
      await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`)
    ).json()) as MailpitList;
    const match = list.messages?.find((m) => subject.test(m.Subject));
    if (match) {
      const message = (await (
        await fetch(`${MAILPIT_URL}/api/v1/message/${match.ID}`)
      ).json()) as MailpitMessage;
      const href = /href="([^"]*\/verify\?[^"]*)"/.exec(message.HTML)?.[1];
      if (href) return href.replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email matching ${subject} arrived for ${to}`);
}

test.describe("email journey (test inbox)", () => {
  test.skip(!MAILPIT_URL, "Needs MAILPIT_URL (CI's temporary Supabase).");

  test("sign up → confirm → sign out → log in → reset password", async ({
    page,
  }, testInfo) => {
    // One run is enough; the mobile layout is covered by the tests above.
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop only");
    test.setTimeout(90_000);

    const email = `e2e-${randomUUID().slice(0, 8)}@example.com`;
    const password = "first password 123";
    const newPassword = "second password 456";

    // Sign up.
    await page.goto("/signup");
    await byLabel(page, "Your name").fill("E2E Tester");
    await byLabel(page, "Work email").fill(email);
    await byLabel(page, "Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/check-email$/);

    // Can't log in before confirming.
    await page.goto("/login");
    await byLabel(page, "Email").fill(email);
    await byLabel(page, "Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(visibleForm(page).getByRole("alert")).toContainText(
      "Please confirm your email first",
    );

    // Confirm via the emailed link → signed in → business setup → dashboard.
    await page.goto(await emailLink(email, /confirm/i));
    await completeOnboarding(page, "E2E Journey Co");
    await expect(byTestId(page, "signed-in-as")).toHaveText(email);

    // Signed-in users skip the login page.
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/);

    // Sign out.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login\?signedOut=1$/);
    await expect(visibleForm(page).getByRole("status")).toHaveText(
      "You've been signed out.",
    );

    // Protected page is closed again; login returns to it.
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
    await byLabel(page, "Email").fill(email);
    await byLabel(page, "Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);

    // Password reset.
    await page.goto("/forgot-password");
    await byLabel(page, "Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page).toHaveURL(/\/check-email$/);
    await page.goto(await emailLink(email, /reset/i));
    await expect(page).toHaveURL(/\/reset-password$/);
    await newPasswordField(page).fill(newPassword);
    await confirmPasswordField(page).fill(newPassword);
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);

    // Old password no longer works; new one does.
    await byLabel(page, "Email").fill(email);
    await byLabel(page, "Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(visibleForm(page).getByRole("alert")).toHaveText(
      "Incorrect email or password.",
    );
    await byLabel(page, "Password").fill(newPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
