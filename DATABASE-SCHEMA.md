# Database Schema

**Status:** Partially built. `profiles`, `organizations`, `memberships` and `platform_admins` (M2.2), `agents` and `agent_versions` (M3.3) and `knowledge_sources` (M3.4) exist; all other tables are still PROPOSED. The SQL in `supabase/migrations/` is the source of truth where it differs from this document.
**Last updated:** 2026-12-19

## Conventions

- Postgres (Supabase). Primary keys are `uuid` (`gen_random_uuid()`).
- **Every tenant-owned table has `org_id uuid not null`**, an index on it, and RLS enabled.
- `created_at timestamptz default now()`; `updated_at` maintained by trigger.
- Enums are Postgres `text` + `check` constraints, which are easier to evolve than enum types.
- Soft delete is used only where needed for recovery (organizations, and agents via `archived_at`). Everything else uses hard delete with cascades.

## Entity relationships

```mermaid
erDiagram
  auth_users ||--|| profiles : has
  organizations ||--o{ memberships : has
  profiles ||--o{ memberships : has
  organizations ||--o{ agents : owns
  organizations ||--o{ knowledge_sources : owns
  knowledge_sources ||--o{ knowledge_chunks : split_into
  knowledge_sources ||--o{ ingestion_jobs : processed_by
  agents }o--o{ knowledge_sources : agent_sources
  agents ||--o{ agent_versions : published_as
  agents ||--o{ conversations : handles
  conversations ||--o{ messages : contains
  conversations ||--o{ knowledge_gaps : produces
  organizations ||--o{ usage_events : incurs
  organizations ||--o| subscriptions : "has (Phase 5)"
  conversations ||--o{ leads : "captures (Phase 4)"
  organizations ||--o{ audit_logs : records
```

## MVP tables

### `profiles`

| Column     | Type        | Notes                           |
| ---------- | ----------- | ------------------------------- |
| id         | uuid PK     | = `auth.users.id` (FK, cascade) |
| full_name  | text        |                                 |
| created_at | timestamptz |                                 |

### `platform_admins`

`user_id uuid PK → auth.users`. Platform staff are kept **separate** from business roles, and there is no RLS read for normal users.

### `organizations` (a business / tenant)

| Column                  | Type          | Notes                                                                  |
| ----------------------- | ------------- | ---------------------------------------------------------------------- |
| id                      | uuid PK       |                                                                        |
| name                    | text not null |                                                                        |
| industry                | text          | one of 18 values, listed in `INDUSTRIES` (`src/lib/org/validation.ts`) |
| website_url             | text          |                                                                        |
| timezone                | text          | default `UTC`                                                          |
| plan                    | text          | default `trial` (until Phase 5 billing)                                |
| onboarding_completed_at | timestamptz   |                                                                        |
| deleted_at              | timestamptz   | soft delete + scheduled purge                                          |

### `memberships`

| Column  | Type    | Notes                                                     |
| ------- | ------- | --------------------------------------------------------- |
| org_id  | uuid FK | PK part                                                   |
| user_id | uuid FK | PK part                                                   |
| role    | text    | `owner` \| `admin` \| `agent` (human support) \| `viewer` |

Index: `(user_id)`.

### `agents` (built, M3.3)

| Column               | Type                     | Notes                                                                                                                                                           |
| -------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id, org_id           | uuid                     | `unique (id, org_id)` backs the composite foreign key from versions                                                                                             |
| name, description    | text                     | 1–80 / up to 300 characters. Description is for the team only                                                                                                   |
| use_case             | text                     | template key: any industry except `other`, or `blank`                                                                                                           |
| status               | text                     | `draft` \| `published` \| `inactive`                                                                                                                            |
| public_key           | text unique              | random `agt_…`, used by the widget (not a secret, but unguessable)                                                                                              |
| config               | jsonb                    | **draft** settings: schemaVersion, tone, instructions, greeting, fallbackMessage, escalationKeywords, widget. Zod schema: `src/lib/agents/config.ts`. Max 32 KB |
| published_version_id | uuid FK → agent_versions | what is live; can only point at the agent's own version                                                                                                         |
| archived_at          | timestamptz              | archived agents are off, read-only and restorable                                                                                                               |

`allowed_origins` (planned) is added with the widget in M3.8.

### `agent_versions` (built, M3.3)

A snapshot of `name` and `config` at publish time (`id, agent_id, org_id, version, name, config, published_by, created_at`). Users can read but never change or delete versions, so owners can edit a draft without affecting what is live, and copy an old version back into the draft.

### `agent_knowledge_sources`

`(agent_id, source_id, org_id)`. Each agent chooses which knowledge sources it uses.

### `knowledge_sources` (built, M3.4)

One row per file, web page, question and answer, or text. The row is also its own background job (see D-018).

| Column                              | Type                   | Notes                                                                           |
| ----------------------------------- | ---------------------- | ------------------------------------------------------------------------------- |
| id, org_id                          | uuid                   |                                                                                 |
| type                                | text                   | `file` \| `url` \| `faq` \| `text`                                              |
| title                               | text                   | file name, page title, or the question of a `faq` (max 300)                     |
| status                              | text                   | `uploading` \| `queued` \| `processing` \| `ready` \| `failed`                  |
| content                             | text                   | plain text that was read or typed (max 500,000 characters)                      |
| error_message                       | text                   | written for the owner                                                           |
| url                                 | text                   | for web pages                                                                   |
| storage_path, mime_type, size_bytes | text, text, bigint     | for files. Path is `{org_id}/{id}` in the private `knowledge` bucket            |
| attempts, claim_id, claimed_at      | int, uuid, timestamptz | background work; `claim_id` stops a slow worker from overwriting a newer result |
| last_processed_at                   | timestamptz            |                                                                                 |

### `knowledge_chunks`

| Column      | Type              | Notes                                             |
| ----------- | ----------------- | ------------------------------------------------- |
| id          | uuid PK           |                                                   |
| org_id      | uuid              | denormalized for RLS + filtering                  |
| source_id   | uuid FK (cascade) |                                                   |
| chunk_index | int               |                                                   |
| content     | text              |                                                   |
| metadata    | jsonb             | heading path, page number, url                    |
| token_count | int               |                                                   |
| embedding   | vector(N)         | N fixed by chosen embedding model (decided in M3) |
| fts         | tsvector          | generated column from `content`                   |

Indexes: HNSW on `embedding` (cosine), GIN on `fts`, btree `(org_id, source_id)`.
Search runs through a `SECURITY INVOKER` SQL function `match_chunks(org_id, source_ids[], query_embedding, query_text, k)` implementing hybrid RRF.

### `ingestion_jobs`

**Not built.** Replaced by status columns on `knowledge_sources` (D-018).

### `conversations`

| Column                      | Type        | Notes                                                                          |
| --------------------------- | ----------- | ------------------------------------------------------------------------------ |
| id                          | uuid PK     |                                                                                |
| org_id, agent_id            | uuid FK     |                                                                                |
| agent_version_id            | uuid        | which config answered                                                          |
| visitor_id                  | text        | random id from widget                                                          |
| token_hash                  | text        | hash of the visitor's conversation token                                       |
| channel                     | text        | `widget` \| `test` (test console conversations are kept separate from metrics) |
| status                      | text        | `open` \| `needs_human` \| `human_active` (P4) \| `resolved` \| `closed`       |
| resolution                  | text        | `ai_resolved` \| `human_resolved` \| `unresolved` \| null                      |
| assigned_to                 | uuid        | Phase 4                                                                        |
| csat_score                  | smallint    | Phase 4                                                                        |
| origin_url, user_agent      | text        | context only                                                                   |
| started_at, last_message_at | timestamptz | index `(org_id, last_message_at desc)`                                         |

### `messages`

| Column                                     | Type        | Notes                                                |
| ------------------------------------------ | ----------- | ---------------------------------------------------- |
| id                                         | uuid PK     |                                                      |
| org_id, conversation_id                    | uuid        |                                                      |
| role                                       | text        | `visitor` \| `assistant` \| `human` \| `system`      |
| content                                    | text        |                                                      |
| source_chunk_ids                           | uuid[]      | citations                                            |
| confidence                                 | real        | 0–1                                                  |
| flags                                      | text[]      | e.g. `no_answer`, `escalated`, `injection_suspected` |
| model, provider                            | text        |                                                      |
| input_tokens, output_tokens, cached_tokens | int         |                                                      |
| latency_ms                                 | int         |                                                      |
| created_at                                 | timestamptz | index `(conversation_id, created_at)`                |

### `knowledge_gaps`

`id, org_id, agent_id, conversation_id, message_id, question, status (open|answered|dismissed), resolved_source_id, created_at`. This powers the **Improve** loop.

### `usage_events` and `usage_monthly`

- `usage_events`: `org_id, agent_id, kind (chat|embedding), provider, model, input_tokens, output_tokens, cached_tokens, cost_micros bigint, created_at`. Append-only.
- `usage_monthly`: `(org_id, period)` rollup of messages, conversations, tokens and cost, updated in the same transaction as each event. This is what limits are checked against.
- `model_prices`: `provider, model, input_per_mtok_micros, output_per_mtok_micros, cached_per_mtok_micros, effective_from`. Prices live in data, not code.

### `audit_logs`

`id, org_id, actor_user_id, action, target_type, target_id, ip, metadata jsonb, created_at`. Insert-only. Covers publishing an agent, deleting a source, role changes, exports and billing changes.

## Later phases (designed, not built)

- **Phase 4:** `leads` (`name, email, phone, inquiry_type, message, consent_text, consent_at, retention_until`), `invitations`, `notifications`, `conversation_assignments` history.
- **Phase 5:** `subscriptions` (`stripe_customer_id, stripe_subscription_id, plan, status, current_period_end, cancel_at`), `plans` (limits as data), `stripe_events` (processed webhook IDs for idempotency).

## RLS policy model

- Helper: `public.org_role(org uuid) returns text` (`SECURITY DEFINER`, `search_path` pinned). It returns the caller's role in that org, or null.
- **Read:** `org_role(org_id) is not null`.
- **Write:** role ∈ (`owner`,`admin`) for agents, knowledge and settings; `agent` role may update conversations and messages (Phase 4).
- `knowledge_chunks`, `ingestion_jobs`, `usage_*`, `audit_logs`: **read-only** to members. Writes happen only via the service role in server code.
- `platform_admins`: no policies for regular users. Admin features use the service role behind an explicit `requirePlatformAdmin()` check.
- Storage bucket `knowledge` is **private**. The object path prefix `{org_id}/` is checked by storage policies.

## Built functions (M2.2)

| Function                                             | Who can call    | Purpose                                                                       |
| ---------------------------------------------------- | --------------- | ----------------------------------------------------------------------------- |
| `org_role(org uuid) → text`                          | signed-in users | Caller's role in `org`, or null. Basis of every tenant policy.                |
| `create_organization(org_name, org_industry) → uuid` | signed-in users | Creates an org and makes the caller its owner, atomically. Max 10 owned orgs. |
| `handle_new_user()`                                  | trigger only    | Creates a `profiles` row on signup (`full_name` from signup metadata).        |
| `set_updated_at()`                                   | trigger only    | Maintains `updated_at`.                                                       |

**Grants (on top of RLS):** signed-in users may `select` profiles/organizations/memberships (rows filtered by RLS); `update` only `profiles.full_name` and `organizations.(name, industry, website_url, timezone, onboarding_completed_at)`. No user inserts/deletes on these tables. Signed-out visitors (`anon`) have no access.

## Built functions (M3.3)

All require the `owner` or `admin` role and are callable by signed-in users only.

| Function                                                             | Purpose                                                                                                                    |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `create_agent(org, agent_name, agent_use_case, agent_config) → uuid` | Creates a draft. Max 10 non-archived agents per business; locks the business row so simultaneous requests can't exceed it. |
| `publish_agent(agent) → int`                                         | Snapshots the draft as the next version and makes it live. Adds no version if nothing changed.                             |
| `set_agent_active(agent, active)`                                    | Turns a published agent off or on.                                                                                         |
| `set_agent_archived(agent, archived)`                                | Archives (and turns off) or restores. Restoring respects the cap and leaves the agent off.                                 |

**Grants:** users may `select` both tables (rows filtered by RLS) and `update` only `agents.(name, description, config)`, and only while not archived.

## Built functions (M3.4)

| Function                                        | Who         | Purpose                                                                                     |
| ----------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------- |
| `create_knowledge_source(…) → uuid`             | owner/admin | Adds a source. Max 200 per business, of which 25 files; safe against simultaneous requests. |
| `update_knowledge_text(source, title, content)` | owner/admin | Edits a `faq` or `text`.                                                                    |
| `queue_knowledge_source(source)`                | owner/admin | Queues a file or web page to be read (again).                                               |
| `delete_knowledge_source(source)`               | owner/admin | Deletes permanently. The app deletes the stored file first.                                 |
| `claim_knowledge_source(source)`                | server only | Gives queued or stuck work to exactly one worker, at most 3 times.                          |

**Grants:** users may only `select` (rows filtered by RLS). **Storage:** the `knowledge` bucket is private and has no user policies, so only server code can read files.

## Migrations

| Migration                               | Purpose                                                                              | Destructive |
| --------------------------------------- | ------------------------------------------------------------------------------------ | ----------- |
| `20261209143348_tenancy_foundation.sql` | profiles, organizations, memberships, platform_admins; helper functions; grants; RLS | No          |
| `20261219100000_agents.sql`             | agents, agent_versions; create/publish/active/archive functions; grants; RLS         | No          |
| `20261220090000_more_industries.sql`    | Widens the allowed values of `organizations.industry` and `agents.use_case`          | No          |
| `20261220150000_knowledge_sources.sql`  | knowledge_sources, its functions, private `knowledge` storage bucket                 | No          |
