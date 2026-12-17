import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  AppShell,
  isActive,
  type NavItem,
} from "@/components/app-shell/app-shell";
import { axeViolations } from "../setup/axe";

// next/navigation needs the Next.js router, which doesn't exist in jsdom.
const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const items: NavItem[] = [
  { href: "/dashboard", label: "Overview", exact: true },
  { href: "/dashboard/agents", label: "Agents" },
  { href: "/dashboard/conversations", label: "Conversations" },
];

function renderShell() {
  return render(
    <AppShell productName="Support Builder" nav={items}>
      <h1>Agents</h1>
    </AppShell>,
  );
}

describe("isActive", () => {
  it("matches exact paths and nested paths unless exact", () => {
    const [overview, agents] = items as [NavItem, NavItem];
    expect(isActive("/dashboard", overview)).toBe(true);
    expect(isActive("/dashboard/agents", overview)).toBe(false);
    expect(isActive("/dashboard/agents", agents)).toBe(true);
    expect(isActive("/dashboard/agents/123", agents)).toBe(true);
    // A shared prefix that isn't a path segment must not match.
    expect(isActive("/dashboard/agents-archive", agents)).toBe(false);
  });
});

describe("AppShell", () => {
  beforeEach(() => {
    nav.pathname = "/dashboard/agents/123";
  });

  it("has landmarks, a skip link and marks the current page", async () => {
    const { container } = renderShell();

    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(
      screen.getByRole("link", { name: "Skip to main content" }),
    ).toHaveAttribute("href", "#main");

    const mainNav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(mainNav).getByRole("link", { name: "Agents" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(mainNav).getByRole("link", { name: "Overview" }),
    ).not.toHaveAttribute("aria-current");

    expect(await axeViolations(container)).toEqual([]);
  });

  it("opens the mobile menu as a named dialog and closes it after navigating", async () => {
    renderShell();
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    const menu = screen.getByRole("dialog", { name: "Support Builder" });
    const menuNav = within(menu).getByRole("navigation", { name: "Main" });
    expect(await axeViolations(document.body)).toEqual([]);

    await userEvent.click(
      within(menuNav).getByRole("link", { name: "Conversations" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
});
