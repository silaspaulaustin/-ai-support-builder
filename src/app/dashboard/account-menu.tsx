import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/session";

/**
 * Top-bar account area: who is signed in, and a sign-out button.
 * Sign-out is a form POST to a Server Action (not a link), so another site
 * can't sign users out by embedding a URL.
 */
export async function AccountMenu() {
  const user = await requireUser();
  return (
    <div className="flex items-center gap-3">
      {user.email && (
        <span
          className="hidden max-w-56 truncate text-sm text-muted-foreground sm:inline"
          data-testid="account-email"
        >
          {user.email}
        </span>
      )}
      <form action={signOutAction}>
        <Button type="submit" variant="secondary" size="sm">
          Sign out
        </Button>
      </form>
    </div>
  );
}
