import type { AgentConfig } from "./config";

/**
 * Starter templates. They set behaviour only and never state facts about the
 * business (prices, hours, policies): those must come from the owner's
 * knowledge base (M3.4), or the agent would be inventing them.
 *
 * Wording is a first draft, to be refined with measured results in M3.7.
 */

/** Must match the `use_case` CHECK constraint on public.agents. */
export const TEMPLATE_KEYS = ["home_services", "ecommerce", "blank"] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

type Template = {
  label: string;
  description: string;
  config: (businessName: string) => AgentConfig;
};

const DEFAULT_COLOR = "#0f766e";
const widget = { color: DEFAULT_COLOR, position: "bottom-right" } as const;

export const TEMPLATES: Record<TemplateKey, Template> = {
  home_services: {
    label: "Home services",
    description:
      "For plumbers, HVAC, cleaners and other trades. Answers service questions and collects job details.",
    config: (business) => ({
      schemaVersion: 1,
      tone: "friendly",
      greeting: `Hi! Thanks for contacting ${business}. What can we help you with today?`,
      instructions: [
        "Help customers understand which services are offered, which areas are covered and how booking works.",
        "When someone describes a problem, ask one question at a time: what is happening, where the property is, and how urgent it is.",
        "If a situation could be dangerous (gas smell, sparks, flooding near electrics), first tell them to get to safety and contact emergency services or their utility company. Then offer to connect them with the team.",
        "Do not give a price, arrival time or diagnosis unless it is stated in the business's information.",
        "Do not give step-by-step instructions for gas, electrical or structural repairs.",
      ].join("\n"),
      fallbackMessage:
        "I don't have that information, and I don't want to guess. Would you like me to pass your question to our team?",
      escalationKeywords: [
        "emergency",
        "gas leak",
        "flooding",
        "complaint",
        "speak to a person",
      ],
      widget,
    }),
  },
  ecommerce: {
    label: "E-commerce",
    description:
      "For online stores. Answers questions about products, delivery, returns and payments.",
    config: (business) => ({
      schemaVersion: 1,
      tone: "friendly",
      greeting: `Hi! Welcome to ${business}. Looking for something, or have a question about an order?`,
      instructions: [
        "Help shoppers with product questions, delivery, returns, exchanges and payment methods.",
        "When someone is choosing a product, ask what they need it for before suggesting anything.",
        "You cannot look up, change or cancel orders. For anything about a specific order, offer to connect the customer with the team.",
        "Never ask for passwords, full card numbers or security codes. If a customer shares them, ask them not to.",
        "Do not promise stock, discounts, refunds or delivery dates unless they are stated in the business's information.",
      ].join("\n"),
      fallbackMessage:
        "I'm not sure about that, and I don't want to give you the wrong answer. Would you like me to pass your question to our team?",
      escalationKeywords: [
        "refund",
        "chargeback",
        "damaged",
        "never arrived",
        "complaint",
        "speak to a person",
      ],
      widget,
    }),
  },
  blank: {
    label: "Start blank",
    description: "Basic settings only. Write your own instructions.",
    config: (business) => ({
      schemaVersion: 1,
      tone: "professional",
      greeting: `Hello! Welcome to ${business}. How can I help?`,
      instructions: "",
      fallbackMessage:
        "I don't have an answer to that. Would you like me to pass your question to our team?",
      escalationKeywords: ["speak to a person"],
      widget,
    }),
  },
};

export function isTemplateKey(value: unknown): value is TemplateKey {
  return TEMPLATE_KEYS.some((key) => key === value);
}

/** The template to preselect for a business's industry. */
export function templateForIndustry(industry: string | null): TemplateKey {
  return isTemplateKey(industry) ? industry : "blank";
}
