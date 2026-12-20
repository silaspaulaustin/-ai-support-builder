import { z } from "zod";

/**
 * Input rules for business (organization) setup. Pure functions, unit tested
 * directly, used by the onboarding Server Action.
 *
 * The database enforces the same limits (see the tenancy migration), so a
 * request that skips these checks is still rejected there.
 */

/** Must match the `industry` CHECK constraint on public.organizations. */
export const INDUSTRIES = [
  { value: "automotive", label: "Auto repair" },
  { value: "cleaning", label: "Cleaning" },
  { value: "ecommerce", label: "E-commerce / online store" },
  { value: "education", label: "Tutoring and classes" },
  { value: "electrical", label: "Electrician" },
  { value: "events", label: "Events and photography" },
  { value: "fitness", label: "Gym or fitness" },
  { value: "home_services", label: "Home services (general)" },
  { value: "hotel", label: "Hotel or accommodation" },
  { value: "hvac", label: "Heating and cooling (HVAC)" },
  { value: "landscaping", label: "Landscaping and garden care" },
  { value: "pet_services", label: "Pet care" },
  { value: "plumbing", label: "Plumbing" },
  { value: "professional_services", label: "Professional services" },
  { value: "real_estate", label: "Real estate" },
  { value: "restaurant", label: "Restaurant or café" },
  { value: "salon_spa", label: "Salon or spa" },
  { value: "other", label: "Other" },
] as const;

export type Industry = (typeof INDUSTRIES)[number]["value"];

const INDUSTRY_VALUES = INDUSTRIES.map((i) => i.value) as [
  Industry,
  ...Industry[],
];

export function industryLabel(value: string | null): string | null {
  return INDUSTRIES.find((i) => i.value === value)?.label ?? null;
}

export const ORG_NAME_MAX = 120;
const URL_MAX = 2048;

/**
 * Turns what people type ("acme.com", "www.acme.com/contact",
 * "https://acme.com") into a full https URL, or null if it isn't a public
 * website address. Rejects other schemes (javascript:, ftp:, file:),
 * embedded usernames/passwords, and hosts without a dot (e.g. "localhost").
 *
 * This only checks the FORMAT. When the knowledge base later fetches pages
 * from this address (M3.4), that code must separately block private and
 * internal network addresses.
 */
export function normalizeWebsiteUrl(input: string): string | null {
  const value = input.trim();
  if (value.length === 0 || value.length > URL_MAX) return null;
  if (/\s/.test(value)) return null;

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
  if (hasScheme && !/^https?:\/\//i.test(value)) return null;

  let url: URL;
  try {
    url = new URL(hasScheme ? value : `https://${value}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;

  const host = url.hostname;
  const labels = host.split(".");
  if (labels.length < 2 || labels.some((l) => l.length === 0)) return null;
  // A real top-level domain is letters (or punycode "xn--…"), not digits.
  // This also rejects raw IP addresses like 192.168.0.1.
  const tld = labels.at(-1)!;
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i.test(tld)) return null;

  const normalized = url.toString();
  return normalized.length <= URL_MAX ? normalized : null;
}

/** True if `value` is a time zone this server's Intl data recognises. */
export function isValidTimeZone(value: string): boolean {
  if (value.length === 0 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const onboardingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your business name.")
    .max(ORG_NAME_MAX, `Use at most ${ORG_NAME_MAX} characters.`),
  industry: z.enum(INDUSTRY_VALUES, "Choose your industry."),
  websiteUrl: z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      const url = normalizeWebsiteUrl(value);
      if (!url) {
        ctx.addIssue({
          code: "custom",
          message: "Enter a website address like example.com.",
        });
        return z.NEVER;
      }
      return url;
    }),
  // Detected by the browser; anything unexpected falls back to UTC rather
  // than blocking setup.
  timezone: z
    .string()
    .catch("UTC")
    .transform((value) => (isValidTimeZone(value) ? value : "UTC")),
});

export type OnboardingInput = z.output<typeof onboardingSchema>;
