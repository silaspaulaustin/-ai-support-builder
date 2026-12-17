import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * Checks WCAG 2.2 contrast for the colour tokens in globals.css, in both the
 * light and dark themes. jsdom can't measure rendered contrast, so this is
 * the automated guard that a token change doesn't make text unreadable.
 */
const css = readFileSync(
  new URL("../../src/app/globals.css", import.meta.url),
  "utf8",
);

function tokensIn(block: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/gi)) {
    tokens[m[1]!] = m[2]!.toLowerCase();
  }
  return tokens;
}

// The first `:root { ... }` is the light theme; the one inside the
// prefers-color-scheme media query is the dark theme.
const light = tokensIn(css.match(/^:root\s*\{([^}]*)\}/m)?.[1] ?? "");
const dark = tokensIn(
  css.match(/prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([^}]*)\}/)?.[1] ??
    "",
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio]
const TEXT = 4.5; // WCAG 1.4.3 normal text
const UI = 3; // WCAG 1.4.11 non-text UI (input borders, focus ring)
const pairs: Array<[string, string, number]> = [
  ["foreground", "background", TEXT],
  ["foreground", "surface", TEXT],
  ["foreground", "surface-muted", TEXT],
  ["muted-foreground", "background", TEXT],
  ["muted-foreground", "surface", TEXT],
  ["muted-foreground", "surface-muted", TEXT],
  ["muted-foreground", "secondary", TEXT],
  ["primary-foreground", "primary", TEXT],
  ["primary-foreground", "primary-hover", TEXT],
  ["secondary-foreground", "secondary", TEXT],
  ["secondary-foreground", "secondary-hover", TEXT],
  ["danger-foreground", "danger", TEXT],
  ["danger-foreground", "danger-hover", TEXT],
  ["success-foreground", "success", TEXT],
  ["warning-foreground", "warning", TEXT],
  ["danger", "surface", TEXT], // error messages under inputs
  ["primary", "background", UI], // primary-coloured indicators
  ["input-border", "surface", UI],
  ["input-border", "background", UI],
  ["ring", "background", UI],
  ["ring", "surface", UI],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme colour tokens", (_name, theme) => {
  it("defines every token the light theme defines", () => {
    expect(Object.keys(theme).sort()).toEqual(Object.keys(light).sort());
  });

  it.each(pairs)("%s on %s meets %s:1", (fg, bg, min) => {
    const a = theme[fg];
    const b = theme[bg];
    expect(a, `missing --${fg}`).toBeDefined();
    expect(b, `missing --${bg}`).toBeDefined();
    expect(contrast(a!, b!)).toBeGreaterThanOrEqual(min);
  });
});

describe("contrast()", () => {
  it("matches known reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });
});
