import { z } from "zod";

/**
 * An agent's settings: the one definition shared by the editor, templates,
 * and (later) the AI engine and website widget.
 *
 * Stored as JSON in agents.config (draft) and agent_versions.config
 * (published). `schemaVersion` records the format: if a later milestone
 * changes it, old versions can still be recognised and upgraded.
 */

export const TONES = [
  { value: "friendly", label: "Friendly", hint: "Warm and conversational" },
  { value: "professional", label: "Professional", hint: "Polite and precise" },
  { value: "concise", label: "Concise", hint: "Short, to the point" },
] as const;

export const WIDGET_POSITIONS = [
  { value: "bottom-right", label: "Bottom right" },
  { value: "bottom-left", label: "Bottom left" },
] as const;

export const AGENT_NAME_MAX = 80;
export const DESCRIPTION_MAX = 300;
export const INSTRUCTIONS_MAX = 4000;
export const GREETING_MAX = 300;
export const FALLBACK_MAX = 500;
export const KEYWORDS_MAX = 20;
export const KEYWORD_LENGTH_MAX = 50;

const valuesOf = <T extends string>(
  options: readonly { readonly value: T }[],
): [T, ...T[]] => options.map((o) => o.value) as [T, ...T[]];

/** Browsers submit line breaks as \r\n; store \n so comparisons are stable. */
const text = z.string().transform((s) => s.replace(/\r\n?/g, "\n").trim());

const requiredText = (max: number, emptyMessage: string) =>
  text.pipe(
    z.string().min(1, emptyMessage).max(max, `Use at most ${max} characters.`),
  );

export const agentNameSchema = requiredText(
  AGENT_NAME_MAX,
  "Enter a name for your agent.",
);

export const agentConfigSchema = z.object({
  schemaVersion: z.literal(1),
  tone: z.enum(valuesOf(TONES), "Choose a tone."),
  instructions: text.pipe(
    z
      .string()
      .max(INSTRUCTIONS_MAX, `Use at most ${INSTRUCTIONS_MAX} characters.`),
  ),
  greeting: requiredText(GREETING_MAX, "Enter a greeting."),
  fallbackMessage: requiredText(FALLBACK_MAX, "Enter a fallback message."),
  escalationKeywords: z
    .array(
      z
        .string()
        .min(1)
        .max(
          KEYWORD_LENGTH_MAX,
          `Keep each word or phrase under ${KEYWORD_LENGTH_MAX + 1} characters.`,
        ),
    )
    .max(KEYWORDS_MAX, `Use at most ${KEYWORDS_MAX} words or phrases.`),
  widget: z.object({
    color: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^#[0-9a-f]{6}$/, "Choose a colour."),
    position: z.enum(valuesOf(WIDGET_POSITIONS), "Choose a position."),
  }),
});

export type AgentConfig = z.output<typeof agentConfigSchema>;

/** Splits "refund, Speak to a person" into clean, lowercase, unique phrases. */
export function parseKeywords(input: string): string[] {
  const phrases = input
    .split(/[,\n]/)
    .map((k) => k.trim().replace(/\s+/g, " ").toLowerCase())
    .filter(Boolean);
  return [...new Set(phrases)];
}

/** Everything the editor form submits. */
export const agentDraftSchema = z.object({
  name: agentNameSchema,
  description: text.pipe(
    z
      .string()
      .max(DESCRIPTION_MAX, `Use at most ${DESCRIPTION_MAX} characters.`),
  ),
  config: agentConfigSchema,
});

export type AgentDraft = z.output<typeof agentDraftSchema>;

export function parseAgentForm(formData: FormData) {
  const field = (name: string) => String(formData.get(name) ?? "");
  return agentDraftSchema.safeParse({
    name: field("name"),
    description: field("description"),
    config: {
      schemaVersion: 1,
      tone: field("tone"),
      instructions: field("instructions"),
      greeting: field("greeting"),
      fallbackMessage: field("fallbackMessage"),
      escalationKeywords: parseKeywords(field("escalationKeywords")),
      widget: { color: field("color"), position: field("position") },
    },
  });
}

/** First message per form field ("config.widget.color" → "color"). */
export function agentFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const names = issue.path.filter((p) => typeof p === "string");
    out[names.at(-1) ?? "form"] ??= issue.message;
  }
  return out;
}

/** True if two saved drafts would behave identically. */
export function sameAgentContent(
  a: { name: string; config: AgentConfig },
  b: { name: string; config: AgentConfig },
): boolean {
  // Parsing puts keys in schema order, so equal settings give equal JSON.
  const key = (x: { name: string; config: AgentConfig }) =>
    JSON.stringify([x.name, agentConfigSchema.parse(x.config)]);
  return key(a) === key(b);
}
