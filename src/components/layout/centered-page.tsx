import Link from "next/link";
import type { ReactNode } from "react";

import { PRODUCT_NAME } from "@/lib/brand";

/**
 * Simple centred frame with the product name on top. Used by the signed-out
 * pages (log in, sign up…) and the business setup page.
 */
export function CenteredPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center bg-surface-muted px-4 py-10 sm:py-16">
      {/* Inside <header> so all content belongs to a landmark (screen-reader
          users navigate by landmarks). */}
      <header className="mb-8">
        <Link
          href="/"
          className="text-lg font-semibold focus-visible:outline-2 focus-visible:outline-ring"
        >
          {PRODUCT_NAME}
        </Link>
      </header>
      <main className="w-full max-w-md">{children}</main>
    </div>
  );
}
