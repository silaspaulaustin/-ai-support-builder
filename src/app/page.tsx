import Link from "next/link";

import { buttonClasses } from "@/components/ui/button";

/**
 * Placeholder home page. It is intentionally honest: the product is still
 * being built. The real marketing page comes later.
 */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-24">
      <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
        In development
      </p>
      <h1 className="text-4xl font-semibold tracking-tight text-balance">
        AI Support Agent Builder
      </h1>
      <p className="text-lg leading-relaxed text-muted-foreground">
        Turn your website and documents into a support agent that answers from
        your real business information and hands off to a human when it
        isn&apos;t sure.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className={buttonClasses("primary", "lg")}>
          Create an account
        </Link>
        <Link href="/login" className={buttonClasses("secondary", "lg")}>
          Log in
        </Link>
      </div>
      <p className="text-sm text-muted-foreground">
        Early development: accounts work; agent features are on the way.
      </p>
    </main>
  );
}
