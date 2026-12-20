# Project Roadmap

**Last updated:** 2026-12-17
Status labels: COMPLETED · IN PROGRESS · BLOCKED · NEEDS REVIEW · NOT STARTED

## Milestone approval process

1. **Before** each milestone I post a brief: what, why, how it fits, technologies, files affected, credentials needed, expected outcome, risks.
2. You approve (or adjust). Routine work inside an approved milestone proceeds without further check-ins.
3. I stop and ask before: architecture changes, stack changes, destructive DB operations, new paid services, auth/authorization model changes, pricing model changes, retention changes, and anything touching production.
4. **After** each milestone I post an ENGINEERING PROGRESS REPORT. A milestone is COMPLETED only when typecheck, lint, tests and build pass and the feature has been exercised.

## Phase 1 — Discovery & architecture — COMPLETED (approved 2026-12-08)

| Milestone                                                               | Status                                  |
| ----------------------------------------------------------------------- | --------------------------------------- |
| M1.1 Inspect project state                                              | COMPLETED                               |
| M1.2 Competitor research (pricing; onboarding not yet hands-on)         | COMPLETED (partial: no hands-on trials) |
| M1.3 Positioning, MVP scope, architecture, schema, AI/RAG design, risks | COMPLETED                               |

## Phase 2 — Foundation — COMPLETED (2026-12-17)

M2.1 status: **COMPLETED**. Local checks pass, and the GitHub Actions CI run (including E2E) passed, as reported by the product owner.

M2.2 status: **COMPLETED** (2026-12-17). Migration applied to the dev project; 15/15 live tenant-isolation tests pass locally; GitHub CI green (reported by product owner; integration tests skipped there until CI has a database, see D-011).

M2.3 status: **COMPLETED** (2026-12-17). Product owner reviewed the `/design-system` preview; merged to `main`; locally Vitest 87/87 and E2E 22/22; GitHub CI green (reported by product owner).

| Milestone             | Deliverable                                                                                                  | Done when                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| M2.1 Project scaffold | Git, Next.js + TS + Tailwind, ESLint/Prettier, Vitest, Playwright, env validation, CI                        | All checks green locally + CI       |
| M2.2 Supabase wiring  | Supabase clients (user + service), first migration (profiles, orgs, memberships, RLS helper), RLS tests      | Cross-tenant test proves isolation  |
| M2.3 Design system    | Tokens, typography, core components (Button, Input, Card, Dialog, Toast, Table, EmptyState), app shell + nav | Components render; a11y lint passes |

## Phase 3 — MVP — IN PROGRESS

M3.1 status: **COMPLETED** (2026-12-17). CI green incl. the full email journey (sign-up → confirm → login/logout → reset → old password rejected). Product owner confirmed sign-up + email confirmation on the hosted project. M3.2 status: **COMPLETED** (2026-12-17). CI green (incl. email journey with the setup step); product owner completed setup on the hosted project and saw the business on the dashboard. M3.3 status: **COMPLETED** (2026-12-20). CI green (2388b71); product owner completed the whole agent flow on the hosted project. Follow-up at the owner's request: 18 industries, 17 industry templates and clearer login messages (CI green, ff5073c). M3.4 status: **NEEDS REVIEW** (2026-12-20). Built and verified locally (Vitest 302/302, E2E 48 passed); awaiting CI and the product owner's check.

| Milestone                     | Deliverable                                                                                                      |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| M3.1 Auth                     | Sign up, verify email, login/logout, reset password, protected routes                                            |
| M3.2 Onboarding & org         | Create business, industry, website; dashboard shell with empty states                                            |
| M3.3 Agents                   | CRUD, config editor, templates (17 industries + blank), draft/publish/deactivate, versions                       |
| M3.4 Knowledge base           | Upload PDF/DOCX/TXT, URL, FAQ/text; storage; job queue; status/errors; delete/reprocess                          |
| M3.5 RAG pipeline             | Extract, chunk, embed, hybrid search SQL, retrieval tests                                                        |
| M3.6 AI engine + test console | Provider abstraction, prompt builder, streaming, tools (escalate/no-answer), sources shown, usage metering, caps |
| M3.7 Evaluation suite         | Fixture business, eval runner, baseline scores, model choice validated                                           |
| M3.8 Widget                   | Loader script, iframe embed, public API, origin allowlist, rate limits, streaming, mobile                        |
| M3.9 Conversations + gaps     | Transcript list/view, needs-human flag, knowledge-gap inbox with "add answer"                                    |
| M3.10 MVP hardening           | E2E journey test, security review of MVP, staging deploy                                                         |

## Phase 4 — Business operations — NOT STARTED

Human reply + assignment + realtime, email notifications, lead capture with consent, team invites & roles, analytics (definitions documented), CSAT, sitemap ingestion & re-sync, basic platform admin.

## Phase 5 — Monetization — NOT STARTED

Stripe Checkout, Billing Portal, webhooks (signature verified, idempotent), plan limits enforced server-side, usage dashboard, payment-failure handling, upgrade/downgrade/cancel.

## Phase 6 — Advanced (evaluate on demand) — NOT STARTED

Shopify order status, booking integrations, WhatsApp, email channel, multiple locations, API access, workflows, voice.

## Phase 7 — Production readiness — NOT STARTED

Security review, load test, error monitoring, backups & restore drill, migration review, launch checklist (see SECURITY.md and TESTING.md).
