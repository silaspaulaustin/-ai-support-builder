# API Documentation

**Status:** Authentication (M3.1), business setup (M3.2), agents (M3.3) and knowledge (M3.4) built; widget endpoints still PROPOSED.
**Last updated:** 2026-12-20

## Built: authentication (M3.1)

| Surface                           | Type                      | Input (validated with Zod)                           | Result                                                                                                                                           |
| --------------------------------- | ------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `signUpAction`                    | Server Action             | `fullName` (1–100), `email`, `password` (8–72 bytes) | Redirect `/check-email`. Same response whether or not the email exists.                                                                          |
| `logInAction`                     | Server Action             | `email`, `password`, `next` (optional)               | Redirect to `safeNextPath(next)` (default `/dashboard`). Errors: "Incorrect email or password", "Please confirm your email first", rate limited. |
| `forgotPasswordAction`            | Server Action             | `email`                                              | Always redirect `/check-email` (except when rate limited).                                                                                       |
| `resetPasswordAction`             | Server Action             | `password`, `confirmPassword`                        | Requires the session created by the reset link. Redirect `/dashboard`.                                                                           |
| `signOutAction`                   | Server Action (POST only) | —                                                    | Redirect `/login?signedOut=1`.                                                                                                                   |
| `GET /auth/confirm?code=…&next=…` | Route handler             | `code` **or** `token_hash`+`type`; `next`            | Creates the session from an email link, redirects to `next`. On failure: `/login?error=confirm_link` or `/forgot-password?error=reset_link`.     |

Code: `src/lib/auth/actions.ts`, `src/app/auth/confirm/route.ts`. Server Actions return `{ error?, fieldErrors?, values? }` to the form (never the password) instead of the JSON error shape below, which is for HTTP APIs.

Protected pages: `/dashboard/**` and `/onboarding` (proxy redirect + `requireUser()` per page).

## Built: business setup (M3.2)

| Surface                    | Type          | Input (validated with Zod)                                                                                                 | Result                                                                                                                                                  |
| -------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `completeOnboardingAction` | Server Action | `name` (1–120), `industry` (one of 18), `websiteUrl` (optional; normalised to https), `timezone` (IANA; falls back to UTC) | Creates the business via `create_organization()` (or finishes a half-created one), sets details + `onboarding_completed_at`, redirects to `/dashboard`. |

Code: `src/lib/org/actions.ts`, `src/lib/org/current.ts`. Routing: `/dashboard` → `/onboarding` until setup is finished; `/onboarding` → `/dashboard` afterwards.

## Built: agents (M3.3)

Server Actions in `src/lib/agents/actions.ts`. Each returns `{ error?, success?, fieldErrors? }`.

| Action                   | Input                                                   | Result                                                            |
| ------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------- |
| `createAgentAction`      | `name`, `template`                                      | Draft from the template, redirect to its page                     |
| `saveAgentAction`        | `agentId`, all settings, `intent` (`save` or `publish`) | Saves the draft; with `publish`, also makes it live               |
| `setAgentActiveAction`   | `agentId`, `active`                                     | Turns a published agent off or on                                 |
| `setAgentArchivedAction` | `agentId`, `archived`                                   | Archives (redirect to the list) or restores                       |
| `restoreVersionAction`   | `agentId`, `versionId`                                  | Copies a past version into the draft; what is live doesn't change |

Pages: `/dashboard/agents`, `/dashboard/agents/new`, `/dashboard/agents/[agentId]`.

## Built: knowledge (M3.4)

Server Actions in `src/lib/knowledge/actions.ts`:

| Action                                                         | Input                                                                | Result                                                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `addTextAction` / `updateTextAction`                           | `type` (`faq` or `text`), `title`, `content` (max 20,000 characters) | Adds or edits typed knowledge                                                                    |
| `addPageAction`                                                | `url`                                                                | Adds one web page and reads it in the background                                                 |
| `prepareUploadAction` → browser uploads → `finishUploadAction` | file name and size, then `sourceId`                                  | One-time permission to upload straight to private storage, then reads the file in the background |
| `readAgainAction`                                              | `sourceId`                                                           | Retries a failed item or refreshes a web page                                                    |
| `deleteSourceAction` / `cancelUploadAction`                    | `sourceId`                                                           | Permanently deletes the item and its file                                                        |

`GET /api/jobs/knowledge` with `Authorization: Bearer <JOBS_SECRET>` finishes work that was cut off. Returns `{ processed }`, or 401.

Pages: `/dashboard/knowledge`, `/dashboard/knowledge/new`, `/dashboard/knowledge/[sourceId]`.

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
