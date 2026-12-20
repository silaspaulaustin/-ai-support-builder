import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import { requireOrganization } from "@/lib/org/current";
import { industryLabel } from "@/lib/org/validation";

export const metadata: Metadata = { title: "Overview" };

/**
 * Setup steps. A step without `href` is NOT built yet: it is labelled
 * "Coming next" and has no link until its milestone ships.
 */
const NEXT_STEPS: { title: string; description: string; href?: string }[] = [
  {
    title: "Create your AI agent",
    description:
      "Choose a template for your industry and set your agent's tone and rules.",
    href: "/dashboard/agents",
  },
  {
    title: "Add your knowledge",
    description:
      "Upload documents, FAQs or your website so the agent answers from your facts.",
    href: "/dashboard/knowledge",
  },
  {
    title: "Add the chat widget to your site",
    description: "Paste one line of code to put your agent on your website.",
  },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <Suspense
          fallback={<p className="text-sm text-muted-foreground">&nbsp;</p>}
        >
          <SignedInAs />
        </Suspense>
      </div>

      <Suspense fallback={<BusinessSkeleton />}>
        <BusinessDetails />
      </Suspense>

      <section aria-labelledby="next-steps" className="flex flex-col gap-4">
        <h2 id="next-steps" className="text-lg font-semibold">
          Next steps
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {NEXT_STEPS.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full">
                <CardHeader>
                  <Badge>{step.href ? "Ready to use" : "Coming next"}</Badge>
                  <CardTitle as="h3" className="text-base">
                    <span className="sr-only">Step {index + 1}: </span>
                    {step.href ? (
                      <Link
                        href={step.href}
                        className="text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {step.title}
                      </Link>
                    ) : (
                      step.title
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{step.description}</CardDescription>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Auth check for this page (redirects if signed out). */
async function SignedInAs() {
  const user = await requireUser();
  return (
    <p className="text-sm text-muted-foreground">
      Signed in as{" "}
      <span className="font-medium text-foreground" data-testid="signed-in-as">
        {user.email}
      </span>
    </p>
  );
}

/** Sends users who haven't set up their business to /onboarding. */
async function BusinessDetails() {
  const org = await requireOrganization();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <span data-testid="business-name">{org.name}</span>
        </CardTitle>
        <CardDescription>Your business</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <dt className="text-muted-foreground">Industry</dt>
            <dd className="font-medium" data-testid="business-industry">
              {industryLabel(org.industry) ?? "Not set"}
            </dd>
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground">Website</dt>
            <dd className="truncate font-medium" data-testid="business-website">
              {org.websiteUrl ? (
                <a
                  href={org.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {org.websiteUrl}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                "Not added"
              )}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

function BusinessSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-40 rounded-lg border border-border bg-surface shadow-card"
    />
  );
}
