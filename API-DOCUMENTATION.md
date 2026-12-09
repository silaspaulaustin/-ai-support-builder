# API Documentation

**Status:** PROPOSED boundaries (Phase 1). No endpoints exist yet.
**Last updated:** 2026-12-08

## Boundaries

| Surface                              | Auth                                               | Used by                        |
| ------------------------------------ | -------------------------------------------------- | ------------------------------ |
| Server actions (dashboard mutations) | Supabase session + RLS                             | Dashboard UI                   |
| `/api/widget/*`                      | Agent public key + Origin allowlist + rate limit   | Embedded widget                |
| `/api/jobs/*`                        | Shared secret header (`JOBS_SECRET`) / Vercel Cron | Internal background processing |
| `/api/webhooks/stripe`               | Stripe signature (Phase 5)                         | Stripe                         |

All request bodies are validated with shared Zod schemas. Errors use one JSON shape: `{ "error": { "code": string, "message": string } }`.

## Planned public widget endpoints (MVP)

| Method & path                              | Purpose                               | Body / response                                                                                       |
| ------------------------------------------ | ------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `GET /api/widget/config?key=`              | Published agent appearance + greeting | → `{ name, greeting, theme, position }`                                                               |
| `POST /api/widget/conversations`           | Start conversation                    | `{ key, visitorId }` → `{ conversationId, token }`                                                    |
| `POST /api/widget/messages`                | Send message, stream reply (SSE)      | `{ key, conversationId, token, text≤2000 }` → events `delta`, `sources`, `escalated`, `done`, `error` |
| `GET /api/widget/conversations/:id?token=` | Restore history                       | → `{ messages[] }`                                                                                    |
| `POST /api/widget/escalate`                | Visitor asks for a human              | `{ conversationId, token }`                                                                           |

Rate limits (initial; tune later): 20 messages/min per visitor, 60/min per IP, plus per-org daily and monthly caps from the plan.

## Planned internal endpoints

- `POST /api/jobs/ingest` — process next queued ingestion jobs.
- `GET /api/jobs/sweep` — cron: requeue stuck jobs, retry failures with backoff.
- `POST /api/test-chat` — authenticated test console stream (same engine, `channel='test'`).

Full request/response examples will be added as each endpoint is implemented.
