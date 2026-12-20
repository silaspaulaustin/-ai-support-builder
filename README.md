# AI Customer Support Agent Builder

A multi-tenant SaaS that lets small businesses turn their website and documents into a grounded AI support agent: **Create → Train → Test → Deploy → Monitor → Improve.**

## Current status

**Phase 2 — Foundation: COMPLETED. Phase 3 — M3.1 Authentication: COMPLETED. M3.2 Business setup: COMPLETED. M3.3 Agents: COMPLETED. M3.4 Knowledge base: NEEDS REVIEW.** Working: sign up with email verification, log in/out, password reset, business setup (name, industry, website), protected dashboard showing your business, AI agent settings (templates, draft/publish, versions, archive). **Agents can't answer anyone yet.** Also: a knowledge base of files, web pages, Q&As and texts. Not yet: searching that knowledge, AI replies, chat widget (shown on the dashboard as "Coming next"). A component preview is at `/design-system` (not in production). The plan is in [PHASE-1-DISCOVERY-REPORT.md](PHASE-1-DISCOVERY-REPORT.md).

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · Supabase (Postgres, Auth, Storage, pgvector) · Anthropic + OpenAI via a provider abstraction · Stripe (Phase 5) · Vercel · GitHub Actions · Vitest + Playwright.

## Documentation

| Doc                                                        | Purpose                                                   |
| ---------------------------------------------------------- | --------------------------------------------------------- |
| [PHASE-1-DISCOVERY-REPORT.md](PHASE-1-DISCOVERY-REPORT.md) | Research, positioning, MVP scope, risks, approvals needed |
| [ARCHITECTURE.md](ARCHITECTURE.md)                         | System design, AI/RAG engine, widget, jobs                |
| [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md)                   | Tables, relationships, RLS model                          |
| [API-DOCUMENTATION.md](API-DOCUMENTATION.md)               | API boundaries and endpoints                              |
| [PROJECT-ROAD-MAP.md](PROJECT-ROAD-MAP.md)                 | Phases, milestones, status                                |
| [DECISIONS.md](DECISIONS.md)                               | Architecture decision records                             |
| [SECURITY.md](SECURITY.md)                                 | Threat model and controls                                 |
| [TESTING.md](TESTING.md)                                   | Test strategy and results                                 |
| [DEVELOPMENT-LOG.md](DEVELOPMENT-LOG.md)                   | Chronological work log                                    |

## Setup

Requirements: Node.js 24+ (CI uses 24; developed on 26), npm, Git.

```bash
npm install
cp .env.example .env.local      # then fill in values from your Supabase project
npm run env:check               # verifies .env.local (prints names only, never values)
npm run dev                     # http://localhost:3000
```

Database (one-time per machine): `npx supabase login`, then `npx supabase link` and pick the project.

| Command                    | What it does                                                    |
| -------------------------- | --------------------------------------------------------------- |
| `npm run dev`              | Start the dev server                                            |
| `npm run typecheck`        | Generate Next.js route types, then run the TypeScript compiler  |
| `npm run lint`             | ESLint (Next.js + TypeScript rules)                             |
| `npm run format`           | Format everything with Prettier (`format:check` to only verify) |
| `npm test`                 | Unit + integration tests (Vitest)                               |
| `npm run test:integration` | Only live-database tests (tenant isolation)                     |
| `npm run env:check`        | Validate `.env.local` without printing secrets                  |
| `npm run db:push`          | Apply new migrations to the linked Supabase project             |
| `npm run db:types`         | Regenerate TypeScript types from the database schema            |
| `npm run build`            | Production build                                                |
| `npm run test:e2e`         | Browser tests (Playwright) against the production build         |
| `npm run check`            | typecheck + lint + format check + unit tests                    |

First-time E2E setup (downloads a browser, ~150 MB): `npx playwright install chromium`, then `npm run build` and `npm run test:e2e`.

### Project layout

```
src/app/          Next.js routes (pages, layouts, API route handlers)
src/lib/env/      Validated environment variables (server-only vs. browser-safe)
src/lib/supabase/ Supabase clients (browser, server-as-user, admin) + generated DB types
supabase/         CLI config and SQL migrations (source of truth for the schema)
scripts/          Developer scripts (env check)
tests/unit/       Vitest unit tests
tests/integration/ Tests against the real Supabase dev project
tests/e2e/        Playwright browser tests
.github/workflows CI pipeline
```
