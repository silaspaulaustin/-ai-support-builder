import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";

import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { makeDocx, makePdf } from "../helpers/documents";
import { axeViolations, byLabel } from "./helpers";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

test.describe("knowledge", () => {
  test.skip(!url || !secret, "Needs Supabase settings (.env.local or CI).");

  test("add a Q&A, files and a web page → read → edit → delete", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const admin = createClient(url!, secret!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const email = `e2e-knowledge-${randomUUID().slice(0, 8)}@example.com`;
    const password = `pw-${randomUUID()}`;
    const user = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (user.error) throw user.error;
    const orgId = randomUUID();
    const bucket = admin.storage.from("knowledge");
    const storedFiles = async () => {
      const { data, error } = await bucket.list(orgId);
      if (error) throw error;
      return data.map((file) => `${orgId}/${file.name}`);
    };

    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    try {
      const org = await admin.from("organizations").insert({
        id: orgId,
        name: "E2E Salon",
        industry: "salon_spa",
        onboarding_completed_at: new Date().toISOString(),
      });
      if (org.error) throw org.error;
      const member = await admin
        .from("memberships")
        .insert({ org_id: orgId, user_id: user.data.user.id, role: "owner" });
      if (member.error) throw member.error;

      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const item = (title: string) =>
        page.getByRole("listitem").filter({
          has: page.getByRole("link", { name: title, exact: true }),
        });
      const add = async (kind: string) => {
        await page.getByRole("link", { name: "Add knowledge" }).click();
        await byLabel(page, "What do you want to add?").selectOption(kind);
      };

      await page.goto("/login?next=/dashboard/knowledge");
      await byLabel(page, "Email").fill(email);
      await byLabel(page, "Password").fill(password);
      await button("Log in").click();
      await expect(
        page.getByRole("heading", { name: "Nothing here yet" }),
      ).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);

      // Question and answer: errors, add, edit.
      await add("faq");
      await button("Add").click();
      await expect(page.getByText("Enter the question.")).toBeVisible();
      await expect(page.getByText("Enter the answer.")).toBeVisible();
      await byLabel(page, /^Question/).fill("Do you take walk-ins?");
      await byLabel(page, /^Answer/).fill("Yes, before noon.");
      expect(await axeViolations(page)).toEqual([]);
      await button("Add").click();
      await expect(item("Do you take walk-ins?")).toContainText("Ready");
      await page.getByRole("link", { name: "Do you take walk-ins?" }).click();
      await byLabel(page, /^Answer/).fill("Yes, all day.");
      await button("Save changes").click();
      await expect(
        page.getByRole("status").filter({ hasText: "Saved." }),
      ).toBeVisible();
      await page.reload();
      await expect(byLabel(page, /^Answer/)).toHaveValue("Yes, all day.");

      // Files: a wrong type is refused, then Word and PDF are read.
      await page.goto("/dashboard/knowledge");
      await add("file");
      const choose = (name: string, buffer: Buffer) =>
        byLabel(page, /^File/).setInputFiles({
          name,
          // Some computers don't know the type; the app must cope.
          mimeType: "application/octet-stream",
          buffer,
        });
      await choose("photo.png", Buffer.from("x"));
      await expect(page.getByText(/Choose a PDF, Word/)).toBeVisible();
      expect(await axeViolations(page)).toEqual([]);
      await choose(
        "prices.docx",
        makeDocx("<w:p><w:r><w:t>Haircut $30</w:t></w:r></w:p>"),
      );
      await button("Upload file").click();
      await expect(item("prices.docx")).toContainText("Ready");
      await add("file");
      await choose("hours.pdf", makePdf("Open until 6pm"));
      await button("Upload file").click();
      await expect(item("hours.pdf")).toContainText("Ready");
      await page.getByRole("link", { name: "hours.pdf" }).click();
      await expect(
        page.getByRole("textbox", { name: "Text we read" }),
      ).toHaveValue("Open until 6pm");
      expect(await axeViolations(page)).toEqual([]);
      expect(await storedFiles()).toHaveLength(2);

      // Delete for good: the stored file goes too.
      await button("Delete").click();
      expect(await axeViolations(page)).toEqual([]);
      await button("Delete permanently").click();
      await expect(page).toHaveURL(/\/dashboard\/knowledge$/);
      await expect(item("prices.docx")).toBeVisible();
      await expect(item("hours.pdf")).toHaveCount(0);
      expect(await storedFiles()).toHaveLength(1);

      // Web pages: a bad address, then a real public page.
      await add("url");
      await byLabel(page, /^Page address/).fill("http://192.168.0.1/admin");
      await button("Add page").click();
      await expect(
        page.getByText("Enter a page address like example.com/services."),
      ).toBeVisible();
      await byLabel(page, /^Page address/).fill("example.com");
      await button("Add page").click();
      await expect(item("Example Domain")).toContainText("Ready", {
        timeout: 30_000,
      });
      await page.getByRole("link", { name: "Example Domain" }).click();
      await expect(button("Read again")).toBeVisible();

      // A made-up id shows "not found".
      await page.goto(`/dashboard/knowledge/${randomUUID()}`);
      await expect(
        page.getByRole("heading", { name: "Not found" }),
      ).toBeVisible();

      expect(pageErrors).toEqual([]);
    } finally {
      const files = await storedFiles();
      if (files.length > 0) await bucket.remove(files);
      const org = await admin.from("organizations").delete().eq("id", orgId);
      const deleted = await admin.auth.admin.deleteUser(user.data.user.id);
      if (org.error) throw org.error;
      if (deleted.error) throw deleted.error;
    }
  });
});
