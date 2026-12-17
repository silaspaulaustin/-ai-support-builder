import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

/**
 * Next.js Proxy (called "middleware" before Next.js 16): runs before each
 * matching request. Here it keeps the Supabase login session fresh and does
 * quick sign-in redirects. See src/lib/supabase/proxy.ts.
 */
export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static files, images, the health check and the
    // email-link handler (which manages its own session).
    "/((?!_next/static|_next/image|favicon.ico|api/health|auth/confirm|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
