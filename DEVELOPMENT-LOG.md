# Development Log

## 2026-12-08 — Phase 1: Discovery & architecture

- Inspected the project folder. It contained only empty documentation files. No code, not a Git repo, located inside OneDrive.
- Researched competitor pricing (Chatbase, Tidio/Lyro, Intercom/Fin, Botpress) via web search. Figures are third-party and unverified; sources are listed in PHASE-1-DISCOVERY-REPORT.md.
- Wrote: PHASE-1-DISCOVERY-REPORT.md, ARCHITECTURE.md, DATABASE-SCHEMA.md, API-DOCUMENTATION.md, PROJECT-ROAD-MAP.md, DECISIONS.md, SECURITY.md (new), TESTING.md, README.md.
- No code, dependencies, database or external services created.
- **Blocked on:** product-owner approval of decisions A1–A8 in the report.

## 2026-12-08 — Approvals received

All Phase 1 recommendations approved (A1–A8). Exception: in practice the project stays in the OneDrive folder; the user declined commands that worked outside it (see D-009).

## 2026-12-08 — M2.1 Project foundation

- Generated the official Next.js starter (`create-next-app@latest`: Next 16.5.1, React 19.3.1, Tailwind 4.3.3) into `scaffold-tmp/`. The project folder name has spaces and capitals, which npm package names can't contain. Root files were written from it; the leftover `scaffold-tmp/` is ignored by Git, TS, ESLint and Prettier and can be deleted by hand.
- Dependencies added: `zod` (validation), `server-only` (build-time guard against leaking server code to the browser). Dev: `vitest`, `@playwright/test`, `prettier`, `prettier-plugin-tailwindcss`, `eslint-config-prettier`, `@types/node@24`.
- **Error 1:** `npm install vitest` failed with ERESOLVE. Cause: the starter pins `@types/node@^20`, while Vitest 5 requires `^22 || >=24`. Fix: upgraded to `@types/node@^24` to match our Node 24 target, as recommended by the Next.js Vitest guide. No `--force` or `--legacy-peer-deps`.
- **Error 2:** `tsc` reported `Cannot find name 'LayoutProps'`. Cause: Next.js generates route types (`LayoutProps`, `PageProps`) into `.next/types` during a build. A standalone type check ran before they existed. Fix: `typecheck` runs `next typegen && tsc --noEmit` (documented in the bundled Next.js CLI docs).
- **Tooling issue:** several PowerShell commands showed "command contains malformed syntax that cannot be parsed: push timed out after 5000ms" in the approval prompt. Cause: Claude Code's PowerShell command parser timing out during its pre-approval safety analysis, not Git (no repository existed yet). Fix: run commands through the Bash tool, one simple command at a time.
- Added: env validation (`src/lib/env/`), `/api/health`, baseline security headers, placeholder home page, Vitest and Playwright configs, CI workflow, Prettier, `.editorconfig`, `.gitattributes`, `.nvmrc`, `.env.example`.
- Verified locally: typecheck ✅, lint ✅, format check ✅, unit tests 7/7 ✅, production build ✅. E2E not run locally (browser not installed); CI not yet run (no GitHub remote).
- `git init -b main`. Checked the tracked-file list: no secrets, `node_modules` or `scaffold-tmp`.
- Product owner added the private GitHub remote and pushed `main`. The GitHub Actions CI run passed (typecheck, lint, format, unit, build, E2E), as reported by the product owner. M2.1 marked COMPLETED.

## 2026-12-09 → 2026-12-16 — M2.2 Supabase wiring

- Product owner created the Supabase dev project and filled `.env.local` (values never shared in chat).
- Added `npm run env:check`: validates `.env.local` and confirms each Supabase key is the right type, printing names only. First run found the values unsaved; fixed by the product owner. Building it exposed a bug in my change (`EnvValidationError.problems` declared but never assigned); fixed.
- Dependencies added: `@supabase/supabase-js`, `@supabase/ssr` (runtime); `supabase` CLI 3.5 (dev). `npm audit`: 0 vulnerabilities. Existing ERESOLVE _warnings_ come from Next's ESLint plugins not yet declaring ESLint 10 support; lint passes.
- Wrote migration `tenancy_foundation` (4 tables, 4 functions, least-privilege grants, RLS). Product owner ran `supabase login` + `supabase link`. Dry run showed exactly 1 migration; confirmed the linked project matches `.env.local`; applied with `npm run db:push` equivalent.
- Note: Supabase CLI v3 targets a _local_ database by default; commands need `--remote` for the hosted project.
- Added `src/lib/supabase/{browser,server,admin}.ts` and generated `database.types.ts`.
- Tenant-isolation test: 15/15 pass against the live dev DB on first run. Hardened the test cleanup to fail loudly and verify nothing is left behind; re-run 15/15.
- Full check: typecheck ✅, lint ✅, format ✅, Vitest 22/22 ✅, build ✅.
- **CI failure after push (2026-12-17):** GitHub Actions reported failure. Reproduced locally by blanking `NEXT_PUBLIC_SUPABASE_URL`: `TypeError: Cannot destructure property 'NEXT_PUBLIC_SUPABASE_URL' of 'env' as it is null`. Cause (my bug): Vitest runs a skipped `describe` body to collect tests, and the body read `env`. Fix: all key-dependent setup moved into `beforeAll`. Verified both modes: without keys 15 skipped / run succeeds; with keys 22/22 pass.
- Fix pushed; GitHub CI green (reported by product owner). M2.2 marked COMPLETED.

## 2026-12-17 — CI database (D-012, option A)

- CI now starts a temporary local Supabase (Docker) before `npm test`; `scripts/ci-supabase-env.mjs` exports its URL/keys (accepts new and legacy key names; prints names only). `REQUIRE_INTEGRATION_TESTS=1` in CI turns a missing database into a failure.
- Verified locally: env script with new-style, legacy and missing keys; required mode fails without a database; full check 22/22. **Not verifiable locally:** `supabase start` (needs Docker); awaiting the CI run.
- CI run green with `Tests 22 passed (22)` (reported by product owner): integration tests now run in CI against the temporary database. D-012 verified.

## 2026-12-17 — M2.3 Design system

- Product owner said "start M2.3 now". Worked on branch `worktree-m2.3-design-system`.
- Dependencies: `radix-ui` 1.9 (runtime). Dev: `jsdom`, `@testing-library/{react,dom,user-event,jest-dom}`, `axe-core`. `npm audit`: 0 vulnerabilities.
- **Error 1:** `npm install -D eslint-plugin-jsx-a11y` failed with ERESOLVE (plugin's peer range stops at ESLint 9; we use 10). Fix: no forced install; the ESLint config loads the copy that `eslint-config-next` already ships (D-013). Verified: 33 strict rules active as errors, and a deliberately broken snippet produces 4 a11y errors.
- Added tokens (`globals.css`), `src/lib/cn.ts`, components Button, Input, Card, Dialog, Toast, Table, EmptyState, the AppShell, and the `/design-system` preview (components gallery + an empty-dashboard example).
- Vitest now has two projects: `node` (unit/integration) and `components` (jsdom).
- Proved the tests can fail: a low-contrast colour made 4 token tests fail; removing the dialog title made the dialog test fail. Both restored.
- **Error 2:** E2E spec used `import.meta`, but Playwright loads `.ts` specs as CommonJS. Fix: resolve the axe file from the project root.
- **Error 3:** 3 E2E failures, all test bugs: the toast text also appears in Radix's screen-reader live region (two matches), and on mobile the sidebar is hidden after the menu closes. Fixed the assertions (and now also assert the live-region announcement).
- Installed Chromium locally into `node_modules` (`PLAYWRIGHT_BROWSERS_PATH=0`) so E2E could run here for the first time.
- Verified locally: typecheck ✅, lint ✅, format ✅, Vitest 72 passed / 15 skipped (integration: no `.env.local` in the worktree; tenancy code unchanged) ✅, build ✅, E2E 22/22 (desktop + mobile) ✅. **Awaiting:** GitHub CI.
- Product owner reviewed the `/design-system` preview in the browser and approved merging. Merged into `main` (conflict only in this log; both entries kept).
- Post-merge fix: Prettier was scanning `.claude/worktrees/` (a full repo copy on another branch). Excluded `.claude` from Prettier, TypeScript, ESLint and Git.
- Post-merge verification on `main`: typecheck ✅, lint ✅, format ✅, Vitest **87/87** ✅ (includes the 15 live tenant-isolation tests, which were skipped in the worktree), build ✅, E2E **22/22** (desktop + mobile) ✅. Awaiting: GitHub CI.
- Pushed; GitHub CI green (reported by product owner). M2.3 and Phase 2 marked COMPLETED.

## 2026-12-17 — M3.1 Authentication

- Approved: email + password only (1a), email verification required (2a).
- Read the bundled Next.js 16 docs first: Middleware is now `proxy.ts`; auth checks belong in a data-access layer, not only layouts; with Cache Components, anything reading cookies must be inside `<Suspense>`.
- Added: `src/lib/auth/{validation,session,actions,form-state}.ts`, `src/lib/supabase/proxy.ts`, `src/proxy.ts`, `/auth/confirm` route, pages `/signup`, `/login`, `/check-email`, `/forgot-password`, `/reset-password`, protected `/dashboard` (shell + account menu + sign out), home page links. No new dependencies.
- Local Supabase config (CI only): email confirmation on, min password 8, redirect allowlist for ports 3100/3000, email rate limit raised for E2E retries. CI keeps Mailpit and exposes `MAILPIT_URL`.
- **Error:** 8 E2E axe failures on first run ("all page content should be contained by landmarks"): the product-name link in the auth layout was outside any landmark. Fixed by wrapping it in `<header>`. Real accessibility bug caught by the tests.
- Verified locally: typecheck ✅, lint ✅, format ✅, Vitest 113/113 ✅, build ✅, E2E 38 passed / 2 skipped (email journey, CI only) ✅. **Not verified yet:** the email journey (needs CI's Mailpit), and sign-up on the hosted project (needs the dashboard redirect setting + a manual test by the product owner).
- **Bug found by the product owner's manual test:** dev overlay "Blocking Route: Next.js encountered the unstable value Date.now() while prerendering" on `/dashboard` (AccountMenu). Cause: with Partial Prefetching, cookies can resolve during a runtime prerender; Supabase's `getClaims()` then reads the clock to check token expiry. Fix (per Next.js `io()` docs, "Synchronous IO after request data"): `await io()` at the start of `getCurrentUser()`. Gap: no local test reached the dashboard signed in. Added E2E "signed-in dashboard" (admin-created, pre-confirmed user: no email sent; deleted afterwards). Passes desktop + mobile on the production build. Full check 113/113 ✅.
- **CI failure (first email-journey run):** 40/42 passed; the journey reached `/reset-password` (so sign-up, confirm, login/logout, reset email and link all worked in CI) but timed out finding `getByLabel("New password", { exact: true })`. Cause (test bug): required labels render "New password *" (aria-hidden asterisk is still label text), so an exact match never succeeds. Fix: match the label start (`/^New password/`). Added a no-email test that uses the same locators and checks the reset page refuses without a valid link. Local: E2E 42 passed / 2 skipped (journey: CI only), Vitest 113/113.
- **CI failure #2 (email journey, final login step):** `getByLabel("Password")` matched 3 inputs — the login field plus the reset page's two fields. Cause: after client-side navigation Next.js 16 keeps recently visited pages mounted but hidden (React `<Activity>`), so their inputs stay in the DOM. Not a user-facing bug (hidden fields are invisible and not in the accessibility tree), but label/test-id lookups include them. Reproduced locally by navigating reset → forgot-password → login via links (same 3-element strict-mode error). Fix: auth E2E lookups go through visible-only helpers (`byLabel`, `byTestId`, `visibleForm`); regression check asserts exactly one visible Password field. Local: E2E 42 passed / 2 skipped (journey: CI only), Vitest 113/113.
- **M3.1 COMPLETED.** CI run 3 green (d71fac6), including the full email journey via the Mailpit test inbox. Product owner had confirmed hosted sign-up + email confirmation by reaching the dashboard. Not verified by a person: password reset on the hosted project (verified in CI only).

## 2026-12-17 — M3.2 Business setup (onboarding)

- Approved: 1a (all six industries), 2a (one business per account in the app). D-015.
- Built `/onboarding` (name, industry, optional website; browser time zone), `completeOnboardingAction`, `getCurrentOrganization()` / `requireOrganization()`, a native `Select` component, a shared `CenteredPage` frame (used by auth pages too), and a dashboard that shows the business plus "Coming next" step cards (placeholders, clearly labelled, no links).
- `/onboarding` added to the proxy's protected paths.
- Tests: 30 unit (validation, URL normalisation), 3 component (Select), 8 live integration (the exact onboarding queries as real users: create, finish, outsider update changes 0 rows, CHECK constraints, soft delete). E2E: new-user setup flow (field errors, details shown, reload, setup not repeatable, axe), signed-out redirect; CI email journey now includes the setup step.
- Local: Vitest 154/154, build ✅ (`/onboarding` partial prerender), E2E 44 passed / 2 skipped (journey: CI only).
- **M3.2 COMPLETED.** CI green on first run (44dc6de). Product owner completed setup on the hosted project and saw their business on the dashboard.

## 2026-12-19 — M3.3 Agents

- Approved: 1a (several agents, cap 10), 2a (archive instead of delete). D-016.
- Migration `20261219100000_agents.sql` applied to the hosted development project (new tables and functions only; dry run first).
- Built the Agents section: list, create from template, settings editor, publish, versions, copy version to draft, off/on, archive/restore. Agents can't answer yet (M3.6), and the pages say so.
- **Bug fixed from M3.2:** on the business setup page, the chosen industry was lost after a validation error (React clears forms after their action; dropdowns don't recover). Reproduced with a test, fixed with `useFormAction`.
- **Build failure fixed:** the sidebar reads the URL, which isn't known ahead of time for pages with an id. It now renders at once and adds the highlight when the URL is known.
- **Slow first requests:** measured pages at 0.1–1 s and saves at 1–2 s locally (several round trips to the hosted database), but up to 6.4 s for the first log-in after a server start. Raised the E2E wait from 5 s to 15 s. Revisit speed when the app is deployed near the database.

## 2026-12-20 — M3.3 completed; more industries; clearer login messages

- **M3.3 COMPLETED.** CI green (2388b71). Product owner ran the whole agent flow on the hosted project.
- Product owner asked for more industries, business-specific template instructions and clearer login instructions. D-017.
- Migration `20261220090000_more_industries.sql` applied to the hosted development project (dry run first; only widens allowed values).
- The "New agent" page now has a dropdown with a live preview of the instructions.
- **Login failure reported by the product owner:** the log showed `AuthRetryableFetchError: fetch failed` from 00:03 to 00:07, so the computer couldn't reach Supabase. Login, sign-up and password forms now say so. This also fixes two misleading cases when offline: "forgot password" claimed an email was on its way, and "reset password" claimed the link had expired.

## 2026-12-20 — M3.4 Knowledge base

- Approved: 1a (one web page at a time), 2a (permanent delete). D-018. CI for the industries change was green (ff5073c).
- Migration `20261220150000_knowledge_sources.sql` applied to the hosted development project (dry run first; new table and private bucket only).
- Built the Knowledge section: Q&As, texts, PDF/Word/text files and web pages, read in the background, with clear errors, retry and permanent delete.
- CI now also starts the file storage service.
- Bug found by the new tests and fixed: `<br>` on web pages became two line breaks.
