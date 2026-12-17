# Testing

**Last updated:** 2026-12-16

## Strategy

| Layer         | Tool                                      | Covers                                                                                                              |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Unit          | Vitest                                    | chunker, prompt builder, validators, cost calc, rate limiter, SSRF guard                                            |
| Integration   | Vitest + Supabase test project            | RLS / tenant isolation, `match_chunks` search, job queue claiming, usage caps                                       |
| API           | Vitest (route handlers)                   | widget API validation, origin checks, auth required on private routes                                               |
| E2E           | Playwright (desktop + mobile Chromium)    | Register → org → upload → agent → test → publish → widget message; mobile viewport                                  |
| AI evals      | Custom runner (`tests/evals`)             | grounded accuracy, fallback on unanswerable, injection resistance, citation correctness. Run manually; costs money. |
| Payments (P5) | Stripe test mode + CLI webhook forwarding | checkout, upgrade, cancel, failed payment                                                                           |

## Rules

- Failure paths are tested as well as success paths.
- Tests are never disabled to get a green build.
- Every milestone runs typecheck, lint, unit/integration tests and the production build.

## Commands

| Command                    | Notes                                                                              |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `npm test`                 | Vitest, `tests/unit` + `tests/integration`, Node environment                       |
| `npm run test:integration` | Only the live-database tests. Need `.env.local` with Supabase keys                 |
| `npm run test:e2e`         | Playwright. Needs `npm run build` first and `npx playwright install chromium` once |
| `npm run check`            | typecheck + lint + format check + all Vitest tests                                 |

**Integration tests and CI:** locally, integration tests talk to your Supabase dev project (from `.env.local`); without those settings they are **reported as skipped**, never silently passed. In CI, a temporary local Supabase is started in Docker with all migrations applied, and `REQUIRE_INTEGRATION_TESTS=1` makes a missing database a **failure** (DECISIONS.md D-012).

## Current coverage

| File                                         | Tests | What it proves                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/env.test.ts`                     | 7     | Valid env accepted; missing vars named; empty = missing; bad URL rejected; short secret rejected; **secret values never appear in errors**; public schema excludes secrets                                                                                                                                                                                        |
| `tests/integration/tenant-isolation.test.ts` | 15    | Against the live dev DB with the browser (publishable) key: signup creates a profile; org creator becomes owner; user A **cannot** list, read, rename or join org B, see B's members or profile; A cannot change its own `plan`; A **can** rename its own org; nobody can read `platform_admins`; signed-out visitors can't read or create orgs; cleanup verified |
| `tests/e2e/smoke.spec.ts`                    | 3     | Home renders an h1; `/api/health` returns ok; security headers present and `X-Powered-By` absent                                                                                                                                                                                                                                                                  |

## Results log

| Date       | Check                       | Result                                                         |
| ---------- | --------------------------- | -------------------------------------------------------------- |
| 2026-12-08 | typecheck                   | ✅ pass                                                        |
| 2026-12-08 | lint                        | ✅ pass (0 problems)                                           |
| 2026-12-08 | format:check                | ✅ pass                                                        |
| 2026-12-08 | unit (Vitest)               | ✅ 7/7 passed                                                  |
| 2026-12-08 | build                       | ✅ pass (routes: `/`, `/_not-found`, `/api/health`)            |
| 2026-12-08 | e2e (Playwright)            | ✅ pass in CI (not run locally: no browser)                    |
| 2026-12-08 | CI                          | ✅ pass (reported by product owner)                            |
| 2026-12-16 | typecheck, lint, format     | ✅ pass                                                        |
| 2026-12-16 | unit + integration (Vitest) | ✅ 22/22 (7 unit + 15 live tenant isolation)                   |
| 2026-12-16 | build                       | ✅ pass                                                        |
| 2026-12-17 | CI (M2.2, first push)       | ❌ fail: skipped suite read null env (fixed)                   |
| 2026-12-17 | CI (M2.2, after fix)        | ✅ pass (integration suite skipped; reported by product owner) |
