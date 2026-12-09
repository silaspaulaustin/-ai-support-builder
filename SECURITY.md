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
