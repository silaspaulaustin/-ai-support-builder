# Security

**Status:** PROPOSED controls (Phase 1). Nothing is implemented or verified yet.
**Last updated:** 2026-12-08

## Threat model (summary)

| Asset                                       | Threat                                          | Control                                                                                                                                       |
| ------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Tenant data (docs, conversations, leads)    | Cross-tenant access                             | RLS on every tenant table keyed by `org_id`; server-side membership checks; automated cross-tenant tests in CI                                |
| Private API keys (AI, Stripe, service role) | Leak to client or Git                           | Server-only modules (`server-only` import), `.env*` in `.gitignore`, Zod env validation, Vercel encrypted env vars, secret scanning on GitHub |
| AI behaviour                                | Prompt injection via docs, URLs or visitor text | Sources wrapped as untrusted data; no side-effect tools for visitors; system-prompt canary; injection eval cases                              |
| URL ingestion                               | SSRF                                            | Resolve DNS and block private/loopback/link-local/metadata IPs; http(s) only; redirect and size limits; timeouts                              |
| File uploads                                | Malware, parser exploits, oversized files       | Allowlist (PDF, DOCX, TXT); magic-byte check; size cap per plan; private bucket; parse server-side only; never serve originals publicly       |
| Public widget API                           | Spam, cost exhaustion, scraping                 | Origin allowlist, rate limits (IP + visitor + agent), per-org daily/monthly caps, input length caps, optional CAPTCHA                         |
| Accounts                                    | Credential stuffing, takeover                   | Supabase Auth with email verification; auth endpoint rate limits; MFA for platform admins (Phase 7)                                           |
| Billing                                     | Forged webhooks                                 | Stripe signature verification + idempotency table (Phase 5)                                                                                   |
| Admin                                       | Privilege escalation                            | Separate `platform_admins` table; service-role access only behind explicit checks; audit log                                                  |

## Roles

- **Platform admin:** our staff only, kept separate from business roles.
- **Business roles:** `owner` (billing, delete org), `admin` (agents, knowledge, settings), `agent` (handle conversations, Phase 4), `viewer` (read-only).

## Web security baseline

Security headers (CSP, `frame-ancestors` on the dashboard, `X-Content-Type-Options`, `Referrer-Policy`); the embed page is the only frameable route. CSRF protection comes from server actions plus same-site cookies. All inputs are validated with Zod at the boundary. Parameterized queries only. Output is escaped (React default; no `dangerouslySetInnerHTML` for model output — Markdown is rendered with a sanitizer).

## Authentication (built in M3.1)

- **Passwords** are stored and checked by Supabase Auth (bcrypt); the app never stores them. Minimum 8 characters, maximum 72 bytes (bcrypt limit).
- **Email verification is required** before first login (hosted default; local/CI config matches).
- **Session check:** `getClaims()` verifies the token signature; `getSession()` (cookie only, untrusted) is not used on the server. Checked in each protected page/action via `requireUser()`; the proxy redirect is only an optimisation.
- **No account enumeration:** sign-up and forgot-password respond identically whether or not the email exists; login says only "Incorrect email or password".
- **Open-redirect guard:** `next` parameters pass through `safeNextPath()` (relative same-site paths only; unit tested against known bypasses).
- **Email links** are built from `NEXT_PUBLIC_APP_URL` (config), never from request headers (host-header injection).
- **Sign-out** is a POST Server Action, so third-party pages can't log users out via a link.
- **Logs** record auth error codes only, never emails or passwords.
- **Rate limiting:** Supabase Auth's built-in limits for now (app-level limits on our own endpoints come with the widget API, M3.8).
- **Limitation:** the default ("PKCE") email links must be opened in the same browser that requested them. Opening elsewhere shows a clear message; switching to `token_hash` email templates removes the limitation (planned with the custom email provider decision).
- **Before launch:** custom SMTP provider (Supabase's built-in sender is rate-limited and for development only), production Site URL and redirect allowlist, consider CAPTCHA on sign-up.

## Business setup (built in M3.2)

- **Creating a business** goes only through the `create_organization()` database function, which makes the caller its owner in the same transaction (no business without an owner; 10-per-account abuse cap).
- **Finishing setup** is an UPDATE allowed only for owners/admins, limited to specific columns (`plan` and `deleted_at` stay server-only). The action requires exactly 1 updated row, so a permission block can't be mistaken for success. Proven by live integration tests (an outsider's update changes 0 rows).
- **Input validation** on the server (Zod), mirrored by database CHECK constraints (industry list, name length, URL length).
- **Website URLs:** format only for now (http/https, real domain, no credentials, no IP addresses). Displayed with `rel="noopener noreferrer nofollow"`. Setup never connects to it. The knowledge base's page reader has its own protection (below).
- **Errors:** a database error while loading the business fails closed (error page), never treated as "no business yet".
- **Logs** record database error codes only, never what the user typed.

## Agents (built in M3.3)

- **Isolation:** agents and versions are visible only to members of the business and editable only by owners/admins. Proven by live tests as an outsider, a viewer and a signed-out visitor.
- **Narrow permissions:** users can directly update only the draft name, description and settings. Status, versions, archive state and the public key change only through database functions that check the role. A missing agent and someone else's agent give the same error.
- **Published versions can't be rewritten** by users, so the record of what was live is reliable.
- **Settings are untrusted input when read back:** an owner could write unusual JSON to their own draft through the database API and publish it, skipping the app's checks. The database caps size and type only, so the AI engine (M3.6) and widget (M3.8) **must parse settings with `agentConfigSchema`** before use.
- **Instructions are not secret:** the editor warns owners not to put private information there, because a chat agent can be talked into repeating its instructions.

## Knowledge base (built in M3.4)

- **Files are private:** stored in a bucket no user can access directly, not even the owner. Uploads use a one-time permission for a single place; type and size are enforced by the storage service too. Proven by live tests.
- **Reading web pages (SSRF):** only http/https on standard ports with real domain names. The IP address is checked as part of connecting, and again after every redirect, so a web address can't reach private networks or cloud settings services. Limits: 20 seconds, 5 MB, 5 redirects.
- **Files are untrusted:** identified by their contents, not their name. Word files are unpacked with a hard size limit, so a "zip bomb" can't use up the server's memory. Text is shown as plain text, never as HTML.
- **Deletion is permanent** and removes the stored file first. If that fails, the item stays listed so nothing is left behind unseen.
- **Logs** record the kind of error only, never document text.
- **Limitation:** a deliberately complex PDF could keep one server process busy for a while. PDFs are limited to 10 MB and 500 pages; revisit at deployment (M3.10).
- **Limitation:** deleting a whole business must also delete its files. That feature doesn't exist yet and must include it.
- **Prompt injection:** documents and web pages can contain text written to manipulate an AI. M3.6 must treat knowledge as information, never as instructions.

## Data handling

- Retention defaults are **pending a product decision** (report Q3).
- Account deletion is soft delete, then a scheduled hard purge of DB rows, storage objects and chunks.
- Leads require explicit consent text stored alongside the record (Phase 4).
- AI providers: confirm and document each provider's API data-use and retention terms before launch.

## Known limitations (honest list)

- No SOC 2 / ISO certification. Not suitable for regulated data (health, payment cards) at launch.
- Single region at MVP.
- Prompt-injection defenses reduce risk but cannot eliminate it. The agent is therefore given no dangerous capabilities.

## Production security checklist (Phase 7)

- [ ] RLS enabled on every table (automated check)
- [ ] Cross-tenant tests pass
- [ ] No secrets in client bundles (build scan)
- [ ] Rate limits verified under load
- [ ] Webhook signatures verified
- [ ] Dependency audit clean of critical issues
- [ ] Backups enabled + restore tested
- [ ] Error monitoring with PII scrubbing
