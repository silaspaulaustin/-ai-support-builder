import { createRequire } from "node:module";

import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
// Turns off ESLint rules that conflict with Prettier formatting. Must be last.
import prettier from "eslint-config-prettier/flat";

// Accessibility lint (M2.3). eslint-config-next already registers the
// jsx-a11y plugin but enables only a few rules, as warnings. We turn on the
// plugin's full "strict" rule set as errors. The plugin is loaded from
// eslint-config-next's own dependency (not installed separately) because its
// published peer range doesn't list ESLint 10 yet, and we don't force installs.
const requireFromNext = createRequire(
  import.meta.resolve("eslint-config-next"),
);
const jsxA11y = requireFromNext("eslint-plugin-jsx-a11y");

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{jsx,tsx}"],
    rules: jsxA11y.flatConfigs.strict.rules,
  },
  prettier,
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Project-specific:
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    // Leftover starter folder from M2.1; safe to delete by hand.
    "scaffold-tmp/**",
    // Claude Code worktrees: full copies of the repo on other branches.
    ".claude/**",
  ]),
]);

export default eslintConfig;
