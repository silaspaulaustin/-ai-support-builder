/**
 * Placeholder home page for the project foundation milestone (M2.1).
 * It is intentionally honest: the product is not built yet. The real
 * landing page is designed after the design system (M2.3).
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
      <p className="text-sm text-muted-foreground">
        Foundation milestone in progress. Sign-up is not available yet.
      </p>
    </main>
  );
}
