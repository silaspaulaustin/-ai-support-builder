import "server-only";

import { parseEnv, serverEnvSchema, type ServerEnv } from "./schema";

let cached: ServerEnv | undefined;

/**
 * Validated server environment. Throws EnvValidationError on first use if
 * anything is missing. Validation is lazy (not at import time) so pages that
 * don't need secrets still build and render.
 *
 * The `server-only` import above makes the build fail if this module is ever
 * pulled into a Client Component.
 */
export function getServerEnv(): ServerEnv {
  cached ??= parseEnv(serverEnvSchema, process.env);
  return cached;
}
