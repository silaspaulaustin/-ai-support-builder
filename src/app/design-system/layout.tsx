import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AppShell, type NavItem } from "@/components/app-shell/app-shell";
import { Badge } from "./badge";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

const icon = (d: string) => (
  <svg
    viewBox="0 0 24 24"
    className="size-4"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);

const nav: NavItem[] = [
  {
    href: "/design-system",
    label: "Components",
    exact: true,
    icon: icon("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"),
  },
  {
    href: "/design-system/empty",
    label: "Empty dashboard",
    icon: icon("M3 12h18M12 3v18"),
  },
];

/**
 * Internal preview of the design system (M2.3). Not linked from the product
 * and hidden from search engines; returns 404 on the production deployment.
 */
export default function DesignSystemLayout({
  children,
}: LayoutProps<"/design-system">) {
  if (process.env.VERCEL_ENV === "production") notFound();

  return (
    <ToastProvider>
      <AppShell
        productName="Support Builder"
        nav={nav}
        headerActions={<Badge>Preview</Badge>}
      >
        {children}
      </AppShell>
    </ToastProvider>
  );
}
