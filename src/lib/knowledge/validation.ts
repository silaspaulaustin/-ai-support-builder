import { TITLE_MAX, TYPED_TEXT_MAX } from "./limits";

export type TypedSource = "faq" | "text";

type ParsedText =
  | { ok: true; title: string; content: string }
  | { ok: false; fieldErrors: Record<string, string> };

/** Validates a question and answer, or a titled text, from a form. */
export function parseKnowledgeText(
  type: TypedSource,
  formData: FormData,
): ParsedText {
  const read = (name: string) =>
    String(formData.get(name) ?? "")
      .replace(/\r\n?/g, "\n")
      .replaceAll("\u0000", "")
      .trim();
  // Titles are a single line.
  const title = read("title").replace(/\s+/g, " ");
  const content = read("content");

  const fieldErrors: Record<string, string> = {};
  if (!title) {
    fieldErrors.title =
      type === "faq" ? "Enter the question." : "Enter a title.";
  } else if (title.length > TITLE_MAX) {
    fieldErrors.title = `Use at most ${TITLE_MAX} characters.`;
  }
  if (!content) {
    fieldErrors.content =
      type === "faq" ? "Enter the answer." : "Enter a text.";
  } else if (content.length > TYPED_TEXT_MAX) {
    fieldErrors.content = `Use at most ${TYPED_TEXT_MAX} characters.`;
  }
  return Object.keys(fieldErrors).length > 0
    ? { ok: false, fieldErrors }
    : { ok: true, title, content };
}
