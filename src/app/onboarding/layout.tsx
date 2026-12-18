import type { Metadata } from "next";

import { CenteredPage } from "@/components/layout/centered-page";
import { PRODUCT_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Set up your business · ${PRODUCT_NAME}`,
  robots: { index: false, follow: false },
};

export default function OnboardingLayout({
  children,
}: LayoutProps<"/onboarding">) {
  return <CenteredPage>{children}</CenteredPage>;
}
