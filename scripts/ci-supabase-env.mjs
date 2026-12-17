/**
 * CI only. Converts `supabase status -o json` (read from stdin) for the
 * temporary local Supabase started inside GitHub Actions into the
 * environment variables our app and tests expect, appended to $GITHUB_ENV.
 *
 *   npx supabase status -o json | node scripts/ci-supabase-env.mjs
 *
 * Accepts both the newer key names (publishable/secret) and the legacy ones
 * (anon/service_role), since the CLI's output has changed between versions.
 * Prints variable NAMES only. (These local keys are throwaway, but we keep
 * the habit of never printing keys.)
 */
import { appendFileSync, readFileSync } from "node:fs";

const status = JSON.parse(readFileSync(0, "utf8"));

// Look up the first present key, case-insensitively.
const lower = Object.fromEntries(
  Object.entries(status).map(([k, v]) => [k.toLowerCase(), v]),
);
function pick(...names) {
  for (const name of names) {
    const value = lower[name.toLowerCase()];
    if (typeof value === "string" && value.length > 0) {
      return { name, value };
    }
  }
  return undefined;
}

const url = pick("API_URL", "api_url");
const publishable = pick("PUBLISHABLE_KEY", "ANON_KEY");
const secret = pick("SECRET_KEY", "SERVICE_ROLE_KEY");

if (!url || !publishable || !secret) {
  console.error("Could not find Supabase URL/keys in `supabase status` JSON.");
  console.error(`Keys present: ${Object.keys(status).join(", ")}`);
  process.exit(1);
}

const target = process.env.GITHUB_ENV;
if (!target) {
  console.error("GITHUB_ENV is not set; this script is meant for CI only.");
  process.exit(1);
}

appendFileSync(
  target,
  [
    `NEXT_PUBLIC_SUPABASE_URL=${url.value}`,
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${publishable.value}`,
    `SUPABASE_SECRET_KEY=${secret.value}`,
    "",
  ].join("\n"),
);

console.log(
  `Exported NEXT_PUBLIC_SUPABASE_URL (from ${url.name}), ` +
    `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (from ${publishable.name}), ` +
    `SUPABASE_SECRET_KEY (from ${secret.name}).`,
);
