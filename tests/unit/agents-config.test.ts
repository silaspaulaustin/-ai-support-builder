import { describe, expect, it } from "vitest";

import {
  agentConfigSchema,
  agentFieldErrors,
  parseAgentForm,
  parseKeywords,
  sameAgentContent,
} from "@/lib/agents/config";
import {
  TEMPLATE_KEYS,
  TEMPLATES,
  templateForIndustry,
} from "@/lib/agents/templates";
import { INDUSTRIES } from "@/lib/org/validation";

function form(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const fields = {
    name: "  Helper ",
    description: "",
    tone: "friendly",
    instructions: "Line one\r\nLine two",
    greeting: "Hello!",
    fallbackMessage: "Not sure.",
    escalationKeywords: "Refund, speak to  a person\nREFUND, ,",
    color: "#0F766E",
    position: "bottom-left",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseKeywords", () => {
  it("splits on commas and lines, cleans up and removes duplicates", () => {
    expect(parseKeywords("Refund, speak to  a person\nREFUND, ,")).toEqual([
      "refund",
      "speak to a person",
    ]);
    expect(parseKeywords("  ")).toEqual([]);
  });
});

describe("parseAgentForm", () => {
  it("normalises valid input", () => {
    expect(parseAgentForm(form()).data).toEqual({
      name: "Helper",
      description: "",
      config: {
        schemaVersion: 1,
        tone: "friendly",
        instructions: "Line one\nLine two",
        greeting: "Hello!",
        fallbackMessage: "Not sure.",
        escalationKeywords: ["refund", "speak to a person"],
        widget: { color: "#0f766e", position: "bottom-left" },
      },
    });
  });

  it("reports each problem against its form field", () => {
    const result = parseAgentForm(
      form({
        name: " ",
        tone: "rude",
        greeting: "",
        instructions: "x".repeat(4001),
        escalationKeywords: "x".repeat(51),
        color: "red;background:url(x)",
        position: "top",
      }),
    );
    expect(Object.keys(agentFieldErrors(result.error!)).sort()).toEqual([
      "color",
      "escalationKeywords",
      "greeting",
      "instructions",
      "name",
      "position",
      "tone",
    ]);
  });

  it("limits the number of hand-off words", () => {
    const many = Array.from({ length: 21 }, (_, i) => `word${i}`).join(",");
    expect(parseAgentForm(form({ escalationKeywords: many })).success).toBe(
      false,
    );
  });

  it("rejects an empty submission instead of crashing", () => {
    expect(parseAgentForm(new FormData()).success).toBe(false);
  });
});

describe("templates", () => {
  it.each(TEMPLATE_KEYS)("%s is valid, even with the longest name", (key) => {
    const config = TEMPLATES[key].config("B".repeat(120));
    expect(agentConfigSchema.parse(config)).toEqual(config);
  });

  it("exist for every industry except Other", () => {
    expect([...TEMPLATE_KEYS].sort()).toEqual(
      INDUSTRIES.map((i) => (i.value === "other" ? "blank" : i.value)).sort(),
    );
  });

  it.each(TEMPLATE_KEYS.filter((key) => key !== "blank"))(
    "%s names the business and tells the agent not to invent facts",
    (key) => {
      const { instructions, escalationKeywords } =
        TEMPLATES[key].config("Acme");
      expect(instructions).toMatch(/^You are the support assistant for Acme, /);
      expect(instructions).toContain("Only state prices, opening hours");
      expect(instructions).toContain("You cannot ");
      expect(escalationKeywords).toContain("speak to a person");
    },
  );

  it("preselects by industry", () => {
    expect(templateForIndustry("home_services")).toBe("home_services");
    expect(templateForIndustry("ecommerce")).toBe("ecommerce");
    expect(templateForIndustry("hotel")).toBe("hotel");
    expect(templateForIndustry("other")).toBe("blank");
    expect(templateForIndustry(null)).toBe("blank");
  });
});

describe("sameAgentContent", () => {
  const config = TEMPLATES.blank.config("Acme");
  it("ignores key order but notices real changes", () => {
    const reordered = Object.fromEntries(
      Object.entries(config).reverse(),
    ) as typeof config;
    const a = { name: "A", config };
    expect(sameAgentContent(a, { name: "A", config: reordered })).toBe(true);
    expect(sameAgentContent(a, { name: "B", config })).toBe(false);
    expect(
      sameAgentContent(a, { name: "A", config: { ...config, greeting: "Yo" } }),
    ).toBe(false);
  });
});
