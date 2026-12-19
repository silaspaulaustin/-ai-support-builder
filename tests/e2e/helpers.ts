import { resolve } from "node:path";

import type { Page } from "@playwright/test";

const axePath = resolve("node_modules/axe-core/axe.min.js");

export async function axeViolations(page: Page): Promise<string[]> {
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
export const byLabel = (page: Page, label: string | RegExp) =>
  page.getByLabel(label).filter({ visible: true });
export const byTestId = (page: Page, id: string) =>
  page.getByTestId(id).filter({ visible: true });
export const visibleForm = (page: Page) =>
  page.locator("form").filter({ visible: true });
