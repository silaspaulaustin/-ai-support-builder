import { beforeEach, expect, it, vi } from "vitest";

import { GET } from "@/app/api/jobs/knowledge/route";
import { processUnfinishedSources } from "@/lib/knowledge/process";

const SECRET = "a-test-secret-that-is-long-enough-123";

vi.mock("@/lib/env/server", () => ({
  getServerEnv: () => ({ JOBS_SECRET: SECRET }),
}));
vi.mock("@/lib/knowledge/process", () => ({
  processUnfinishedSources: vi.fn(async () => ({ processed: 2 })),
}));

const call = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/jobs/knowledge", {
      headers: authorization ? { authorization } : {},
    }),
  );

beforeEach(() => vi.mocked(processUnfinishedSources).mockClear());

it.each([undefined, "", "Bearer ", "Bearer wrong", SECRET])(
  "refuses %j without doing any work",
  async (header) => {
    expect((await call(header)).status).toBe(401);
    expect(processUnfinishedSources).not.toHaveBeenCalled();
  },
);

it("runs with the right secret", async () => {
  const response = await call(`Bearer ${SECRET}`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ processed: 2 });
});
