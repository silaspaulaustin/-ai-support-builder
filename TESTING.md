# Testing

**Last updated:** 2026-12-08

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

| Command            | Notes                                                                              |
| ------------------ | ---------------------------------------------------------------------------------- |
| `npm test`         | Vitest, `tests/unit` + `tests/integration`, Node environment                       |
| `npm run test:e2e` | Playwright. Needs `npm run build` first and `npx playwright install chromium` once |
| `npm run check`    | typecheck + lint + format check + unit tests                                       |

## Current coverage

| File                      | Tests | What it proves                                                                                                                                                             |
| ------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/env.test.ts`  | 7     | Valid env accepted; missing vars named; empty = missing; bad URL rejected; short secret rejected; **secret values never appear in errors**; public schema excludes secrets |
| `tests/e2e/smoke.spec.ts` | 3     | Home renders an h1; `/api/health` returns ok; security headers present and `X-Powered-By` absent                                                                           |

## Results log

| Date       | Check            | Result                                              |
| ---------- | ---------------- | --------------------------------------------------- |
| 2026-12-08 | typecheck        | ✅ pass                                             |
| 2026-12-08 | lint             | ✅ pass (0 problems)                                |
| 2026-12-08 | format:check     | ✅ pass                                             |
| 2026-12-08 | unit (Vitest)    | ✅ 7/7 passed                                       |
| 2026-12-08 | build            | ✅ pass (routes: `/`, `/_not-found`, `/api/health`) |
| 2026-12-08 | e2e (Playwright) | ⏸ NOT RUN: browser not installed locally            |
| 2026-12-08 | CI               | ⏸ NOT RUN: no GitHub remote yet                     |
