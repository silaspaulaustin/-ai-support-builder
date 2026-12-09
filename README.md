# AI Customer Support Agent Builder

A multi-tenant SaaS that lets small businesses turn their website and documents into a grounded AI support agent: **Create → Train → Test → Deploy → Monitor → Improve.**

## Current status

**Phase 2 — M2.1 Project foundation: COMPLETED.** Next: M2.2 Supabase wiring. The project skeleton, tooling and checks work. There are no product features yet (no sign-up, agents or chat). The plan is in [PHASE-1-DISCOVERY-REPORT.md](PHASE-1-DISCOVERY-REPORT.md).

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
cp .env.example .env.local      # then fill in values (not needed yet for the placeholder page)
npm run dev                     # http://localhost:3000
```

| Command             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| `npm run dev`       | Start the dev server                                            |
| `npm run typecheck` | Generate Next.js route types, then run the TypeScript compiler  |
| `npm run lint`      | ESLint (Next.js + TypeScript rules)                             |
| `npm run format`    | Format everything with Prettier (`format:check` to only verify) |
| `npm test`          | Unit + integration tests (Vitest)                               |
| `npm run build`     | Production build                                                |
| `npm run test:e2e`  | Browser tests (Playwright) against the production build         |
| `npm run check`     | typecheck + lint + format check + unit tests                    |

First-time E2E setup (downloads a browser, ~150 MB): `npx playwright install chromium`, then `npm run build` and `npm run test:e2e`.

### Project layout

```
src/app/          Next.js routes (pages, layouts, API route handlers)
src/lib/env/      Validated environment variables (server-only vs. browser-safe)
tests/unit/       Vitest unit tests
tests/e2e/        Playwright browser tests
.github/workflows CI pipeline
```
