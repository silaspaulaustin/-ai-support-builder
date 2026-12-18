import { CenteredPage } from "@/components/layout/centered-page";

/**
 * Shared frame for the signed-out pages (sign up, log in, password reset).
 * `(auth)` is a route group: it organises files without adding "/auth" to
 * the URLs, so pages live at /login, /signup, etc.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <CenteredPage>{children}</CenteredPage>;
}
