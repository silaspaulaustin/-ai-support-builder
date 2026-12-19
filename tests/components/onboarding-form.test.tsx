import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { OnboardingForm } from "@/components/onboarding/onboarding-form";

vi.mock("@/lib/org/actions", () => ({
  completeOnboardingAction: async (_prev: unknown, formData: FormData) => ({
    fieldErrors: { name: "Enter your business name." },
    values: {
      name: String(formData.get("name")),
      industry: String(formData.get("industry")),
      websiteUrl: String(formData.get("websiteUrl")),
    },
  }),
}));

it("keeps the chosen industry and website after a validation error", async () => {
  render(<OnboardingForm />);
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Industry" }),
    "ecommerce",
  );
  await userEvent.type(
    screen.getByRole("textbox", { name: "Website (optional)" }),
    "acme.com",
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Continue to dashboard" }),
  );
  await screen.findByText("Enter your business name.");
  expect(
    screen.getByRole("textbox", { name: "Website (optional)" }),
  ).toHaveValue("acme.com");
  expect(screen.getByRole("combobox", { name: "Industry" })).toHaveValue(
    "ecommerce",
  );
});
