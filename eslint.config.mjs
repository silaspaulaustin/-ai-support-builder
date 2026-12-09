import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
// Turns off ESLint rules that conflict with Prettier formatting. Must be last.
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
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
  ]),
]);

export default eslintConfig;
