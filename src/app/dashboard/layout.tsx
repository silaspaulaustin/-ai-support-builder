import type { Metadata } from "next";
import { Suspense } from "react";

import { AppShell, type NavItem } from "@/components/app-shell/app-shell";
import { PRODUCT_NAME } from "@/lib/brand";

import { AccountMenu } from "./account-menu";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: `%s · ${PRODUCT_NAME}` },
  robots: { index: false, follow: false },
};

// More sections (Conversations…) are added in the
// milestones that build them, so the menu never links to empty pages.
const nav: NavItem[] = [
  {
    href: "/dashboard",
    label: "Overview",
    exact: true,
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />
      </svg>
    ),
  },
  {
    href: "/dashboard/agents",
    label: "Agents",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 12a8 8 0 0 1-8 8H4l2-3.5A8 8 0 1 1 21 12z" />
      </svg>
    ),
  },
  {
    href: "/dashboard/knowledge",
    label: "Knowledge",
    icon: (
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 19.5V5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1 0-4h14" />
      </svg>
    ),
  },
];

/**
 * Signed-in area. The shell renders immediately; the account menu needs the
 * session (cookies), so it streams in inside <Suspense>. Each page still
 * checks the user itself: layouts don't re-run on every navigation, so they
 * must not be the only guard (Next.js auth guide).
 */
export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return (
    <AppShell
      productName={PRODUCT_NAME}
      nav={nav}
      headerActions={
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
