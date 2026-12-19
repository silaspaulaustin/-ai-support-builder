"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as RadixDialog } from "radix-ui";
import { Suspense, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export type NavItem = {
  href: string;
  label: string;
  /** Decorative icon (hidden from screen readers). */
  icon?: ReactNode;
  /** Only highlight on an exact path match (use for a section's root page). */
  exact?: boolean;
};

export type AppShellProps = {
  productName: string;
  nav: NavItem[];
  /** Right side of the top bar: e.g. the account menu (M3.1). */
  headerActions?: ReactNode;
  children: ReactNode;
};

export function isActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.href) return true;
  return !item.exact && pathname.startsWith(`${item.href}/`);
}

/**
 * The signed-in dashboard frame: sidebar navigation on desktop, a menu
 * button that opens the same navigation in a panel on small screens, a
 * "Skip to main content" link for keyboard users, and a single <main>
 * landmark for the page.
 */
export function AppShell({
  productName,
  nav,
  headerActions,
  children,
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-full flex-1">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>

      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface-muted lg:flex">
        <div className="flex h-14 items-center px-5 font-semibold">
          {productName}
        </div>
        <CurrentNavList items={nav} label="Main" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-border bg-background px-4 lg:px-8">
          <RadixDialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <RadixDialog.Trigger
              className="flex size-10 items-center justify-center rounded-md hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring lg:hidden"
              aria-label="Open menu"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </RadixDialog.Trigger>
            <RadixDialog.Portal>
              <RadixDialog.Overlay className="fixed inset-0 z-40 bg-overlay/50 lg:hidden" />
              <RadixDialog.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-overlay lg:hidden"
              >
                <div className="flex h-14 items-center justify-between px-5">
                  <RadixDialog.Title className="font-semibold">
                    {productName}
                  </RadixDialog.Title>
                  <RadixDialog.Close
                    aria-label="Close menu"
                    className="flex size-10 items-center justify-center rounded-md hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="size-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    >
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </RadixDialog.Close>
                </div>
                <CurrentNavList
                  items={nav}
                  label="Main"
                  onNavigate={() => setMenuOpen(false)}
                />
              </RadixDialog.Content>
            </RadixDialog.Portal>
          </RadixDialog.Root>

          <span className="font-semibold lg:hidden">{productName}</span>
          <div className="ml-auto flex items-center gap-2">{headerActions}</div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="flex-1 px-4 py-8 outline-none lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

type NavListProps = {
  items: NavItem[];
  label: string;
  onNavigate?: () => void;
};

/**
 * The menu with the current page highlighted. On pages with an id in the URL
 * the path isn't known when Next.js prerenders, so the same menu without a
 * highlight is shown until it is.
 */
function CurrentNavList(props: NavListProps) {
  return (
    <Suspense fallback={<NavList {...props} pathname="" />}>
      <PathnameNavList {...props} />
    </Suspense>
  );
}

function PathnameNavList(props: NavListProps) {
  return <NavList {...props} pathname={usePathname()} />;
}

function NavList({
  items,
  pathname,
  label,
  onNavigate,
}: NavListProps & { pathname: string }) {
  return (
    <nav aria-label={label} className="flex-1 px-3 py-2">
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {item.icon && (
                  <span aria-hidden="true" className="size-4 shrink-0">
                    {item.icon}
                  </span>
                )}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
