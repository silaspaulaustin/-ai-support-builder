/**
 * Checks .env.local against the server env schema.
 *
 * Run: npm run env:check
 *
 * Prints only variable NAMES and whether they are valid — never values —
 * so the output is safe to paste into a chat or issue.
 */
import {
  EnvValidationError,
  parseEnv,
  serverEnvSchema,
} from "../src/lib/env/schema.ts";

const optional = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY"];

try {
  const env = parseEnv(serverEnvSchema, process.env);
  console.log("Environment OK. Required variables present and valid:");
  for (const key of Object.keys(serverEnvSchema.shape)) {
    if (optional.includes(key)) continue;
    console.log(`  ✓ ${key}`);
  }
  for (const key of optional) {
    const set = key in env && env[key as keyof typeof env] !== undefined;
    console.log(
      `  ${set ? "✓" : "–"} ${key} (optional${set ? "" : ", not set"})`,
    );
  }

  // Catch the common mix-up of pasting a key into the wrong slot.
  // Reports only the key TYPE (from its public prefix), never the key.
  const keyType = (value: string) =>
    value.startsWith("sb_publishable_")
      ? "publishable"
      : value.startsWith("sb_secret_")
        ? "secret"
        : value.startsWith("eyJ")
          ? "legacy JWT (anon or service_role)"
          : "unknown format";
  const pubType = keyType(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const secType = keyType(env.SUPABASE_SECRET_KEY);
  const urlOk = /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(
    env.NEXT_PUBLIC_SUPABASE_URL,
  );
  console.log("\nSupabase sanity checks:");
  console.log(
    `  ${urlOk ? "✓" : "✗"} URL looks like https://<ref>.supabase.co`,
  );
  console.log(
    `  ${pubType === "secret" ? "✗" : "✓"} publishable slot holds: ${pubType}`,
  );
  console.log(
    `  ${secType === "publishable" ? "✗" : "✓"} secret slot holds: ${secType}`,
  );
  if (pubType === "secret") {
    console.error(
      "  DANGER: a secret key is in a NEXT_PUBLIC_ variable and would be sent to browsers.",
    );
    process.exit(1);
  }
  if (secType === "publishable" || !urlOk) process.exit(1);
} catch (error) {
  if (error instanceof EnvValidationError) {
    console.error("Environment check FAILED:");
    for (const problem of error.problems) console.error(`  ✗ ${problem}`);
    process.exit(1);
  }
  throw error;
}
