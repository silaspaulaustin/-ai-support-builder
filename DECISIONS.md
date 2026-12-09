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
- **Supabase key naming:** uses the newer publishable/secret key names (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`). To verify against the Supabase dashboard in M2.2.

All Phase 1 decisions D-001 to D-007 were approved on 2026-12-08.
