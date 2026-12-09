/**
 * Liveness check used by uptime monitors and the E2E test server.
 * Deliberately reveals nothing about configuration or versions.
 */
export function GET() {
  return Response.json({ status: "ok" });
}
