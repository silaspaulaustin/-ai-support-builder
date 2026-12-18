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

// Required fields render "Label *" (the asterisk is aria-hidden but still
// part of the label's text), so match the label's start, not the exact text.
// "Confirm new password" doesn't start with "New", so this stays unique.
const newPasswordField = (page: Page) => page.getByLabel(/^New password/);
const confirmPasswordField = (page: Page) =>
  page.getByLabel(/^Confirm new password/);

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
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Your reset link has expired or was opened in a different browser",
  );
  await expect(page).toHaveURL(/\/reset-password$/);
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

test("sign-up shows field errors for invalid input", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Work email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
  // The typed email is kept; the password is never sent back to the page.
  await expect(page.getByLabel("Work email")).toHaveValue("not-an-email");
  await expect(page.getByLabel("Password")).toHaveValue("");
});

test("login with unknown credentials shows a generic error", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByLabel("Email")
    .fill(`nobody-${randomUUID().slice(0, 8)}@example.com`);
  await page.getByLabel("Password").fill("definitely-wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Incorrect email or password.",
  );
});

test("an invalid email link explains what to do", async ({ page }) => {
  await page.goto("/auth/confirm?code=not-a-real-code&next=%2Fdashboard");
  await expect(page).toHaveURL(/\/login\?error=confirm_link$/);
  await expect(page.locator("form").getByRole("alert")).toContainText(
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

  test("log in → dashboard shows the user → sign out", async ({ page }) => {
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
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Log in" }).click();

      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(
        page.getByRole("heading", { level: 1, name: "Overview" }),
      ).toBeVisible();
      await expect(page.getByTestId("signed-in-as")).toHaveText(email);
      expect(await axeViolations(page)).toEqual([]);

      // Reload: the session survives and the page still renders.
      await page.reload();
      await expect(page.getByTestId("signed-in-as")).toHaveText(email);

      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL(/\/login\?signedOut=1$/);
      expect(pageErrors).toEqual([]);
    } finally {
      const { error } = await admin.auth.admin.deleteUser(created.data.user.id);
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
    await page.getByLabel("Your name").fill("E2E Tester");
    await page.getByLabel("Work email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/check-email$/);

    // Can't log in before confirming.
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Please confirm your email first",
    );

    // Confirm via the emailed link → signed in on the dashboard.
    await page.goto(await emailLink(email, /confirm/i));
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByTestId("signed-in-as")).toHaveText(email);

    // Signed-in users skip the login page.
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/);

    // Sign out.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login\?signedOut=1$/);
    await expect(page.locator("form").getByRole("status")).toHaveText(
      "You've been signed out.",
    );

    // Protected page is closed again; login returns to it.
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login/);

    // Password reset.
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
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
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText(
      "Incorrect email or password.",
    );
    await page.getByLabel("Password").fill(newPassword);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
