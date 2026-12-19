/** Honest status note. Remove once the AI engine and widget ship (M3.6, M3.8). */
export function NotLiveNotice() {
  return (
    <p className="rounded-md border border-border bg-surface-muted px-4 py-3 text-sm">
      <strong className="font-medium">
        Agents can&apos;t answer customers yet.
      </strong>{" "}
      You can set up and publish your agent now. The AI replies and the chat
      widget for your website are still being built.
    </p>
  );
}
