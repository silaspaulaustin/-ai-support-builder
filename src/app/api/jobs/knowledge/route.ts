import { createHash, timingSafeEqual } from "node:crypto";

import { getServerEnv } from "@/lib/env/server";
import { processUnfinishedSources } from "@/lib/knowledge/process";

/**
 * Internal: finishes knowledge sources whose reading was cut off. Meant for a
 * scheduler (set up at deployment, M3.10), which sends the shared secret as
 * `Authorization: Bearer <JOBS_SECRET>`.
 */
export async function GET(request: Request) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  const given = digest(request.headers.get("authorization") ?? "");
  const expected = digest(`Bearer ${getServerEnv().JOBS_SECRET}`);
  // Constant-time, so response times don't reveal how much was right.
  if (!timingSafeEqual(given, expected)) {
    return Response.json(
      { error: { code: "unauthorized", message: "Unauthorized" } },
      { status: 401 },
    );
  }
  return Response.json(await processUnfinishedSources());
}
