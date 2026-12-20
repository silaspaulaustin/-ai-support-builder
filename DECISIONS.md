# Decisions Log

Format: ID · date · status (PROPOSED / APPROVED / REJECTED / SUPERSEDED) · decision · alternatives · reasoning.

## D-001 · 2026-12-08 · PROPOSED — Modular monolith on Next.js + Supabase

- **Decision:** A single Next.js (App Router, TypeScript) app on Vercel, with Supabase for Postgres, Auth and Storage.
- **Alternatives:** Separate API service (NestJS/Fastify); microservices.
- **Why:** Fastest path to a secure MVP with one deploy and one codebase. Supabase RLS gives database-level tenant isolation. We can extract services later if load demands it.

## D-002 · 2026-12-08 · PROPOSED — Widget has no database access

- **Decision:** The widget calls only `/api/widget/*`. The server uses the service role scoped by the agent's public key and origin.
- **Alternatives:** Widget uses the Supabase anon key with RLS for anonymous visitors.
- **Why:** Anonymous RLS policies are easy to get subtly wrong. A narrow server API is easier to reason about, rate-limit and audit.

## D-003 · 2026-12-08 · PROPOSED — pgvector with hybrid search (vector + full-text, RRF)

- **Alternatives:** Pinecone/Weaviate/Qdrant (extra vendor); pure vector search.
- **Why:** Keeps data in one database under the same RLS and backups. Hybrid search handles exact names, prices and SKUs better than vectors alone. Dedicated vector DBs only become relevant at volumes far beyond the MVP.

## D-004 · 2026-12-08 · PROPOSED — OpenAI for embeddings, provider-agnostic chat

- **Why:** Anthropic does not offer an embeddings API. Chat model is configurable per plan/agent (see report §6.4). Needs an OpenAI key.

## D-005 · 2026-12-08 · PROPOSED — Postgres job table for background ingestion

- **Alternatives:** Inngest, Trigger.dev, Supabase Queues/Edge Functions.
- **Why:** No new vendor for the MVP. Uses `FOR UPDATE SKIP LOCKED` + Vercel Cron for retries. Revisit if documents routinely exceed serverless time limits.

## D-006 · 2026-12-08 · PROPOSED — Agent config versioning (draft vs. published)

- **Why:** Owners can edit and test safely without changing what live customers see, and can roll back.

## D-007 · 2026-12-08 · PROPOSED — Model prices stored as data

- **Why:** Prices change. Cost tracking must stay correct without a deploy.

## D-008 · 2026-12-08 · APPROVED — Keep existing hyphenated doc filenames

- **Why:** Files already existed. Renaming them is cosmetic and was not requested.

## D-009 · 2026-12-08 · APPROVED — Build in place inside OneDrive (for now)

- **Context:** The plan recommended moving to a non-synced folder (risk R1). The user declined commands that worked outside the project folder.
- **Decision:** Keep the project where it is. If OneDrive sync causes file locks or slow installs, revisit (pause sync, or move the folder).

## D-010 · 2026-12-08 · APPROVED — Tooling choices for M2.1

- **Validation:** Zod 4, shared by env, API inputs and forms.
- **Tests:** Vitest 5 (unit/integration, Node env for now; jsdom + Testing Library added in M2.3 for components) and Playwright (E2E against the production build, desktop + mobile).
- **Formatting:** Prettier + Tailwind class sorting. `eslint-config-prettier` disables conflicting lint rules.
- **Type checking:** `next typegen && tsc --noEmit`, so route types exist without a full build.
- **Node:** CI on Node 24 LTS (`.nvmrc`); `engines >=24`.
- **Supabase key naming:** uses the newer publishable/secret key names (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`). Verified in M2.2 against Supabase docs; `npm run env:check` confirms the right key type is in each slot.

All Phase 1 decisions D-001 to D-007 were approved on 2026-12-08.

## D-011 · 2026-12-16 · APPROVED (M2.2 brief) — Supabase wiring and tenancy rules

- **Migrations** are SQL files in `supabase/migrations/`, applied with the Supabase CLI (`npm run db:push`), never by clicking in the dashboard. DB types are generated from the live schema (`npm run db:types`).
- **Three clients:** browser and server-as-user (publishable key, RLS applies) and an admin/service client (secret key, bypasses RLS, `server-only`).
- **Organizations are created only through `create_organization()`**, which atomically adds the caller as owner (limit: 10 owned orgs per account, an abuse guard).
- **Least-privilege grants on top of RLS:** users may update only safe columns (`plan` and `deleted_at` are server-only); memberships are read-only to users until invitations/roles (Phase 4); `platform_admins` has no user access.
- **Open (needs decision later):** integration tests are skipped in GitHub CI because CI has no database. Options: a separate Supabase test project with keys stored as GitHub secrets, or Docker-based local Supabase in CI. Recommend deciding before M3.1 so auth tests run in CI.

## D-012 · 2026-12-17 · APPROVED (option A) — CI runs database tests on a temporary local Supabase

- **Decision:** each CI run starts Supabase in Docker (`supabase start`, unneeded services excluded), applies all migrations to an empty database, and runs the integration tests against it. `REQUIRE_INTEGRATION_TESTS=1` makes a missing database a CI failure, not a skip.
- **Alternatives:** a second hosted Supabase project with GitHub secrets (pauses when idle, needs secret management); reusing the dev project (puts the dev secret key in GitHub; rejected).
- **Why:** $0, no secrets in GitHub, fresh isolated data each run, and it proves migrations build a database from scratch. Cost: ~2 extra minutes per run.
- Resolves the open item in D-011.

## D-013 · 2026-12-17 · APPROVED (M2.3 started by product owner; follows Phase 1 "Radix primitives + Tailwind") — Design system

- **Components:** our own small set in `src/components/ui/`, styled with Tailwind. Interactive parts that are hard to make accessible (Dialog, Toast, the mobile menu, `asChild`) use **Radix** (`radix-ui` package), which handles focus trapping, Escape, screen-reader announcements. No full UI kit, no icon library yet (inline SVG).
- **Tokens:** semantic CSS variables in `src/app/globals.css` (`primary`, `muted-foreground`, …), light and dark (follows the OS setting; no manual theme switch yet). Teal primary. Every text/background pair meets WCAG AA (4.5:1 text, 3:1 borders/focus ring); a unit test recomputes this from the CSS.
- **Accessibility enforcement:** the full `jsx-a11y` **strict** lint rule set as errors (Next enables only 6, as warnings); axe-core checks in component tests (jsdom) and in E2E (real Chromium, including colour contrast, light + dark).
- **Plugin loading:** `eslint-plugin-jsx-a11y` is loaded from `eslint-config-next`'s own copy, because the plugin's peer range doesn't list ESLint 10 yet and we don't force installs.
- **Preview route:** `/design-system` (noindex, 404 when `VERCEL_ENV=production`) shows every component inside the app shell. Not linked from the product.
- **Known limits:** `cn()` doesn't merge conflicting Tailwind classes (no `tailwind-merge`); `className` on components is for layout only. Revisit if this bites.

## D-014 · 2026-12-17 · APPROVED (M3.1: options 1a, 2a) — Authentication design

- **Methods:** email + password only for the MVP (Google sign-in can be added later). **Email verification required** before first login.
- **Implementation:** Supabase Auth via `@supabase/ssr` cookies; Server Actions for every form; `/auth/confirm` route accepts both `code` (PKCE, default templates) and `token_hash` (custom templates) links.
- **Session refresh** in `src/proxy.ts` (Next.js 16's renamed middleware); **authorization** in a server-only data-access layer (`requireUser()`, `getClaims()`), per the Next.js auth guide.
- **Signed-in area** lives at `/dashboard`; the sidebar only lists pages that exist.
- **Testing:** the full email journey runs only in CI against the temporary Supabase and its Mailpit inbox, never against the hosted project (fake addresses would bounce and can get a project's email sending restricted).
- **Deferred decision:** a production email provider (custom SMTP) before real customers; flagged in SECURITY.md.

## D-015 · 2026-12-17 · APPROVED (M3.2: options 1a, 2a) — Business setup (onboarding)

- **Industries:** the form offers all six the database allows (home services, e-commerce, restaurant, salon/spa, hotel, other). Agent templates still ship first for home services and e-commerce only (Phase 1, A1).
- **One business per account in the app** for the MVP. The database already allows up to 10 owned businesses; the app uses the oldest membership. A business switcher arrives with team features (Phase 4).
- **No database changes:** setup uses the existing `create_organization()` function (creates the business + owner membership atomically), then an owner-only UPDATE of the allowed columns (`website_url`, `timezone`, `onboarding_completed_at`). The action checks that exactly 1 row was updated, so a permission block can't pass silently.
- **Retry-safe:** if a previous attempt created the business but failed before finishing, the next attempt finishes that business instead of creating a second one.
- **Where the "setup finished?" check lives:** in the pages (`requireOrganization()` on the dashboard; the setup page sends finished users to the dashboard), not in the proxy, so the proxy doesn't make a database query on every request (Next.js guidance: the proxy only does fast, optimistic checks).
- **Website address:** only the format is checked now (http/https, real domain, no embedded passwords, no IP addresses). **Before M3.4 fetches pages from it, that code must also block private/internal network addresses (SSRF).**
- **Time zone:** detected by the browser, validated on the server, falls back to UTC.

## D-016 · 2026-12-19 · APPROVED (M3.3: options 1a, 2a) — Agents

- **Several agents per business**, with a technical cap of 10 non-archived agents. Plan limits arrive in Phase 5.
- **No permanent delete:** agents are archived and can be restored. Later conversations can keep pointing to them.
- **Draft and versions:** edits change a draft; publishing copies it into a version users can't change. Copying an old version back changes only the draft.
- **"Publish" saves the form first**, so what goes live is always what is on screen.
- **Templates set behaviour, never facts** (no prices, hours or policies). Those must come from the knowledge base. Wording gets measured and refined in M3.7.
- **Settings carry a `schemaVersion`** so older versions can be recognised if the format changes.
- **Form handling:** React clears a form after its action runs, which lost dropdown choices after an error. Forms with dropdowns or long text use `useFormAction` (`src/lib/forms/`), which keeps the user's input.

## D-017 · 2026-12-20 · REQUESTED BY PRODUCT OWNER — More industries and tailored templates

- **18 industries, each except "Other" with its own agent template.** Replaces the Phase 1 decision (A1) to ship two first.
- **Each template names the business** and covers what to ask, safety situations, what the agent has no access to, and when to hand off. Shared rules (never invent prices, hours or policies) are added to all of them in one place.
- **Health care, legal and financial businesses are left out on purpose.** Their customers share sensitive data, which the product isn't ready to handle (see SECURITY.md → Known limitations).
- **Template wording is still unmeasured.** It gets evaluated in M3.7.

## D-018 · 2026-12-20 · APPROVED (M3.4: options 1a, 2a) — Knowledge base

- **Web pages are added one at a time.** No automatic crawling of a whole site.
- **Deleting knowledge is permanent**, after a confirmation.
- **All of a business's agents share its knowledge** for now. Choosing sources per agent can be added in M3.5 or later.
- **No separate jobs table (changes D-005):** each source has exactly one job, so its status, attempts and claim live on the source. Reading starts right after the request that adds it.
- **Direct uploads to storage**, because requests to our own server are size-limited when hosted.
- **Own small Word reader instead of a library:** the common ones unpack files without a size limit. It reads the document's text but not headers, footers or pictures.
- **New free libraries:** `unpdf` (PDF), `htmlparser2` (web pages and Word XML), `ipaddr.js` (IP address checks).
