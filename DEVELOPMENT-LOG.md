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
