import axe from "axe-core";

/**
 * Runs the axe-core accessibility checker on rendered output and returns a
 * readable list of violations (empty = none found).
 *
 * Colour contrast can't be measured in jsdom (no layout or computed colours),
 * so that rule is off here; tests/unit/design-tokens.test.ts checks contrast
 * from the token values instead.
 */
export async function axeViolations(
  context: Element | Document = document,
): Promise<string[]> {
  const results = await axe.run(context, {
    rules: { "color-contrast": { enabled: false } },
  });
  return results.violations.map(
    (v) =>
      `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`,
  );
}
