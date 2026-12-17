import Link from "next/link";

import { PRODUCT_NAME } from "@/lib/brand";

/**
 * Shared frame for the signed-out pages (sign up, log in, password reset).
 * `(auth)` is a route group: it organises files without adding "/auth" to
 * the URLs, so pages live at /login, /signup, etc.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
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
