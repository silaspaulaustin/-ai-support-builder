# Testing

**Last updated:** 2026-12-17

## Strategy

| Layer         | Tool                                      | Covers                                                                                                              |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Unit          | Vitest                                    | chunker, prompt builder, validators, cost calc, rate limiter, SSRF guard                                            |
| Integration   | Vitest + Supabase test project            | RLS / tenant isolation, `match_chunks` search, job queue claiming, usage caps                                       |
| API           | Vitest (route handlers)                   | widget API validation, origin checks, auth required on private routes                                               |
| Components    | Vitest + jsdom + Testing Library + axe    | rendering, keyboard/focus behaviour, ARIA wiring, automated a11y scan (no contrast in jsdom)                        |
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
| `npm test`                 | Vitest: `node` project (unit + integration) and `components` project (jsdom)       |
| `npm run test:integration` | Only the live-database tests. Need `.env.local` with Supabase keys                 |
| `npm run test:e2e`         | Playwright. Needs `npm run build` first and `npx playwright install chromium` once |

**Running E2E on this machine:** Chromium is installed inside `node_modules` (to stay in the project folder), so set `PLAYWRIGHT_BROWSERS_PATH=0` for both install and run: `PLAYWRIGHT_BROWSERS_PATH=0 npx playwright test`. A fresh `npm ci` removes it.

**Accessibility checks:** `npm run lint` enforces the jsx-a11y strict rules; component tests run axe-core; E2E runs axe-core in a real browser in light and dark mode (including colour contrast); `tests/unit/design-tokens.test.ts` checks token contrast ratios.
| `npm run check` | typecheck + lint + format check + all Vitest tests |

**Integration tests and CI:** locally, integration tests talk to your Supabase dev project (from `.env.local`); without those settings they are **reported as skipped**, never silently passed. In CI, a temporary local Supabase is started in Docker with all migrations applied, and `REQUIRE_INTEGRATION_TESTS=1` makes a missing database a **failure** (DECISIONS.md D-012).

## Current coverage

| File                                         | Tests                        | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/env.test.ts`                     | 7                            | Valid env accepted; missing vars named; empty = missing; bad URL rejected; short secret rejected; **secret values never appear in errors**; public schema excludes secrets                                                                                                                                                                                                                                                        |
| `tests/integration/tenant-isolation.test.ts` | 15                           | Against the live dev DB with the browser (publishable) key: signup creates a profile; org creator becomes owner; user A **cannot** list, read, rename or join org B, see B's members or profile; A cannot change its own `plan`; A **can** rename its own org; nobody can read `platform_admins`; signed-out visitors can't read or create orgs; cleanup verified                                                                 |
| `tests/unit/design-tokens.test.ts`           | 45                           | Every token pair (text, buttons, error text, input borders, focus ring) meets WCAG AA in **light and dark**; dark theme defines every light token; contrast formula matches reference values                                                                                                                                                                                                                                      |
| `tests/components/primitives.test.tsx`       | 12                           | Button (non-submitting default, loading = disabled + aria-busy, asChild link), Input (label, hint + error announced, aria-invalid, required, typing), Card heading levels, Table caption/column headers, EmptyState; axe clean                                                                                                                                                                                                    |
| `tests/components/overlays.test.tsx`         | 5                            | Dialog is named + described, traps focus, closes on Escape/Cancel/X and returns focus; Toast shows, dismisses, and errors clearly outside its provider; axe clean                                                                                                                                                                                                                                                                 |
| `tests/components/app-shell.test.tsx`        | 3                            | Active-link matching (incl. prefix edge case), landmarks, skip link, aria-current, mobile menu dialog closes after navigating; axe clean                                                                                                                                                                                                                                                                                          |
| `tests/e2e/design-system.spec.ts`            | 8 (×2 viewports)             | Real-browser axe (incl. contrast) light + dark + empty page; dialog by keyboard with focus return; toast shown, announced, dismissed; skip link focuses main; nav aria-current + navigation (desktop + mobile menu); preview is noindex                                                                                                                                                                                           |
| `tests/unit/auth-validation.test.ts`         | 26                           | Open-redirect guard accepts same-site paths and rejects 12 bypass patterns (`//host`, `/\host`, schemes, control chars, overlong); sign-up normalises email/name; password 8 min / 72 **bytes** max; errors never echo the password; login doesn't apply strength rules; reset requires matching passwords                                                                                                                        |
| `tests/e2e/auth.spec.ts`                     | 8 (×2 viewports) + 1 journey | Signed-out `/dashboard` → `/login?next=`; sign-up field errors (password not echoed back); unknown login → generic error; bad email link → clear message; axe clean on 4 auth pages. **Journey (CI only, Mailpit inbox):** sign up → login blocked until confirmed → confirm link → dashboard → signed-in users skip login → sign out → protected again → log in → reset password via email → old password rejected, new accepted |
| `tests/e2e/smoke.spec.ts`                    | 3                            | Home renders an h1; `/api/health` returns ok; security headers present and `X-Powered-By` absent                                                                                                                                                                                                                                                                                                                                  |

## Results log

| Date       | Check                                      | Result                                                                                                                    |
| ---------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-08 | typecheck                                  | ✅ pass                                                                                                                   |
| 2026-12-08 | lint                                       | ✅ pass (0 problems)                                                                                                      |
| 2026-12-08 | format:check                               | ✅ pass                                                                                                                   |
| 2026-12-08 | unit (Vitest)                              | ✅ 7/7 passed                                                                                                             |
| 2026-12-08 | build                                      | ✅ pass (routes: `/`, `/_not-found`, `/api/health`)                                                                       |
| 2026-12-08 | e2e (Playwright)                           | ✅ pass in CI (not run locally: no browser)                                                                               |
| 2026-12-08 | CI                                         | ✅ pass (reported by product owner)                                                                                       |
| 2026-12-16 | typecheck, lint, format                    | ✅ pass                                                                                                                   |
| 2026-12-16 | unit + integration (Vitest)                | ✅ 22/22 (7 unit + 15 live tenant isolation)                                                                              |
| 2026-12-16 | build                                      | ✅ pass                                                                                                                   |
| 2026-12-17 | CI (M2.2, first push)                      | ❌ fail: skipped suite read null env (fixed)                                                                              |
| 2026-12-17 | CI (M2.2, after fix)                       | ✅ pass (integration suite skipped; reported by product owner)                                                            |
| 2026-12-17 | M2.3 typecheck, lint (a11y strict), format | ✅ pass                                                                                                                   |
| 2026-12-17 | M2.3 Vitest                                | ✅ 72 passed, 15 skipped (integration: no `.env.local` in worktree)                                                       |
| 2026-12-17 | M2.3 build                                 | ✅ pass (adds `/design-system`, `/design-system/empty`)                                                                   |
| 2026-12-17 | M2.3 E2E (local, first local run)          | ✅ 22/22 after fixing 3 test bugs                                                                                         |
| 2026-12-17 | M3.1 typecheck, lint, format               | ✅ pass                                                                                                                   |
| 2026-12-17 | M3.1 Vitest                                | ✅ 113/113 (incl. 26 auth validation + 15 live tenant isolation)                                                          |
| 2026-12-17 | M3.1 build                                 | ✅ pass (`/dashboard` partial prerender; proxy active)                                                                    |
| 2026-12-17 | M3.1 E2E (local)                           | ✅ 38 passed, 2 skipped (email journey: CI only). First run: 8 axe failures (auth layout content outside landmarks) fixed |
| 2026-12-17 | M3.1 CI                                    | ⏸ NOT RUN yet (not pushed)                                                                                                |
