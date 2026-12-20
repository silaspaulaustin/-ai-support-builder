import { describe, expect, it } from "vitest";

import { fieldErrors } from "@/lib/auth/validation";
import {
  INDUSTRIES,
  industryLabel,
  isValidTimeZone,
  normalizeWebsiteUrl,
  onboardingSchema,
} from "@/lib/org/validation";

describe("normalizeWebsiteUrl", () => {
  it.each([
    ["acme.com", "https://acme.com/"],
    ["  www.acme.com  ", "https://www.acme.com/"],
    ["acme.com/contact?x=1", "https://acme.com/contact?x=1"],
    ["https://acme.co.uk", "https://acme.co.uk/"],
    ["http://acme.com", "http://acme.com/"],
    ["HTTPS://ACME.COM", "https://acme.com/"],
    ["bücher.de", "https://xn--bcher-kva.de/"],
  ])("accepts %j", (input, expected) => {
    expect(normalizeWebsiteUrl(input)).toBe(expected);
  });

  it.each([
    ["empty", ""],
    ["spaces inside", "acme .com"],
    ["no dot", "localhost"],
    ["javascript scheme", "javascript:alert(1)"],
    ["ftp scheme", "ftp://acme.com"],
    ["file scheme", "file:///etc/passwd"],
    ["mailto", "mailto:a@acme.com"],
    ["credentials", "https://user:pass@acme.com"],
    ["IPv4 address", "http://192.168.0.1"],
    ["IPv6 address", "http://[::1]"],
    ["numeric TLD", "acme.123"],
    ["empty label", "acme..com"],
    ["too long", `acme.com/${"a".repeat(2050)}`],
  ])("rejects %s", (_name, input) => {
    expect(normalizeWebsiteUrl(input)).toBeNull();
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA zones", () => {
    expect(isValidTimeZone("Africa/Lagos")).toBe(true);
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
  });
  it("rejects junk", () => {
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("x".repeat(65))).toBe(false);
  });
});

describe("onboardingSchema", () => {
  const valid = {
    name: "  Acme Plumbing  ",
    industry: "home_services",
    websiteUrl: "acme.com",
    timezone: "Africa/Lagos",
  };

  it("accepts and normalises valid input", () => {
    expect(onboardingSchema.parse(valid)).toEqual({
      name: "Acme Plumbing",
      industry: "home_services",
      websiteUrl: "https://acme.com/",
      timezone: "Africa/Lagos",
    });
  });

  it("treats an empty website as not provided", () => {
    expect(
      onboardingSchema.parse({ ...valid, websiteUrl: "  " }).websiteUrl,
    ).toBeNull();
  });

  it("falls back to UTC for a missing or bad time zone", () => {
    expect(onboardingSchema.parse({ ...valid, timezone: "" }).timezone).toBe(
      "UTC",
    );
    expect(
      onboardingSchema.parse({ ...valid, timezone: "Not/AZone" }).timezone,
    ).toBe("UTC");
    expect(
      onboardingSchema.parse({ ...valid, timezone: undefined }).timezone,
    ).toBe("UTC");
  });

  it("reports a friendly message per field", () => {
    const result = onboardingSchema.safeParse({
      name: "   ",
      industry: "",
      websiteUrl: "not a url",
      timezone: "UTC",
    });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toEqual({
      name: "Enter your business name.",
      industry: "Choose your industry.",
      websiteUrl: "Enter a website address like example.com.",
    });
  });

  it("rejects industries the database doesn't allow", () => {
    const result = onboardingSchema.safeParse({ ...valid, industry: "casino" });
    expect(result.success).toBe(false);
  });

  it("rejects names over 120 characters", () => {
    const result = onboardingSchema.safeParse({
      ...valid,
      name: "a".repeat(121),
    });
    expect(result.success).toBe(false);
  });
});

describe("industries", () => {
  // integration/agents.test.ts checks that they match the database.
  it("have unique values and labels, with Other last", () => {
    expect(new Set(INDUSTRIES.map((i) => i.value)).size).toBe(
      INDUSTRIES.length,
    );
    expect(new Set(INDUSTRIES.map((i) => i.label)).size).toBe(
      INDUSTRIES.length,
    );
    expect(INDUSTRIES.at(-1)?.value).toBe("other");
  });
  it("have readable labels", () => {
    expect(industryLabel("ecommerce")).toBe("E-commerce / online store");
    expect(industryLabel(null)).toBeNull();
    expect(industryLabel("unknown")).toBeNull();
  });
});
