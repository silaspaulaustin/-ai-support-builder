import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

// Playwright runs from the project root (where playwright.config.ts lives).
const axePath = resolve("node_modules/axe-core/axe.min.js");

/**
 * Runs axe-core in the real browser, with every rule on, including colour
 * contrast (which jsdom unit tests can't measure). Returns readable violations.
 */
async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    // @ts-expect-error axe is injected onto window by the script above.
    const results = await window.axe.run(document);
    return (
      results.violations as Array<{
        id: string;
        help: string;
        nodes: Array<{ target: string[] }>;
      }>
    ).map(
      (v) =>
        `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
    );
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`design-system page has no axe violations (${scheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/design-system");
    await expect(
      page.getByRole("heading", { level: 1, name: "Design system" }),
    ).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  });
}

test("empty dashboard preview has no axe violations", async ({ page }) => {
  await page.goto("/design-system/empty");
  await expect(
    page.getByRole("heading", { level: 2, name: "No agents yet" }),
  ).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
});

test("dialog works with the keyboard and returns focus", async ({ page }) => {
  await page.goto("/design-system");
  const trigger = page.getByRole("button", { name: "Delete agent" });
  await trigger.focus();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Delete this agent?" });
  await expect(dialog).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("toast appears and can be dismissed", async ({ page }) => {
  await page.goto("/design-system");
  await page.getByRole("button", { name: "Show success" }).click();
  // Radix also copies the text into a screen-reader live region, so match the
  // visible toast exactly and check the announcement separately.
  const toast = page.getByText("Agent published", { exact: true });
  await expect(toast).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Agent published");
  await page.getByRole("button", { name: "Dismiss notification" }).click();
  await expect(toast).toBeHidden();
});

test("skip link moves focus to the main content", async ({ page }) => {
  await page.goto("/design-system");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("navigation marks the current page and navigates", async ({
  page,
  isMobile,
}) => {
  await page.goto("/design-system");
  if (isMobile) {
    await page.getByRole("button", { name: "Open menu" }).click();
  }
  const nav = isMobile
    ? page.getByRole("dialog").getByRole("navigation", { name: "Main" })
    : page.getByRole("navigation", { name: "Main" });

  await expect(nav.getByRole("link", { name: "Components" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await nav.getByRole("link", { name: "Empty dashboard" }).click();
  await expect(page).toHaveURL(/\/design-system\/empty$/);
  await expect(page.getByRole("dialog")).toBeHidden();
  if (isMobile) {
    // The sidebar is hidden on small screens; reopen the menu to check it.
    await page.getByRole("button", { name: "Open menu" }).click();
  }
  await expect(
    nav.getByRole("link", { name: "Empty dashboard" }),
  ).toHaveAttribute("aria-current", "page");
});

test("design-system preview is hidden from search engines", async ({
  page,
}) => {
  await page.goto("/design-system");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});
