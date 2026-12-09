# Phase 1 — Discovery & Architecture Report

**Status:** NEEDS REVIEW (awaiting product-owner approval)
**Date:** 2026-12-08
**Scope:** Discovery, positioning, MVP scope, architecture, schema, AI/RAG design, risks, roadmap. No application code has been written.

Companion documents (all filled in as part of this phase):
[ARCHITECTURE.md](ARCHITECTURE.md) · [DATABASE-SCHEMA.md](DATABASE-SCHEMA.md) · [API-DOCUMENTATION.md](API-DOCUMENTATION.md) · [PROJECT-ROAD-MAP.md](PROJECT-ROAD-MAP.md) · [DECISIONS.md](DECISIONS.md) · [SECURITY.md](SECURITY.md) · [TESTING.md](TESTING.md) · [DEVELOPMENT-LOG.md](DEVELOPMENT-LOG.md)

---

## 1. Current project state (inspected)

| Item             | Finding                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Source code      | **None.** No `package.json`, no Next.js app, no SQL.                                                                                                                                                                     |
| Docs             | 9 Markdown files existed, **all empty** (`README.md`, `PROJECT-ROAD-MAP.md`, `ARCHITECTURE.md`, `DATABASE-SCHEMA.md`, `API-DOCUMENTATION.md`, `DEVELOPMENT-LOG.md`, `DECISIONS.md`, `TESTING.md`, `CREATE-NEXT-APP.md`). |
| Missing docs     | `SECURITY.md` (now created).                                                                                                                                                                                             |
| Version control  | **Not a Git repository.**                                                                                                                                                                                                |
| Location         | Inside **OneDrive** (`Documents\...`). See risk R1 — this matters once `node_modules` exists.                                                                                                                            |
| Tooling versions | Not checked yet (Node/npm/Git versions unknown).                                                                                                                                                                         |

Naming note: the existing files use hyphens (`PROJECT-ROAD-MAP.md`) where the directive uses underscores (`PROJECT_ROADMAP.md`). I kept your existing names rather than renaming files.

---

## 2. Competitive research

**Method:** web search on 2026-12-08. Most figures come from third-party pricing guides, and sources disagree in places. Treat every number below as **"reported, verify on the vendor's pricing page before quoting."** I did not log into any product, so onboarding observations are not included. That remains an open research task.

| Product             | Reported pricing model (2026)                                                                                                                                             | Who it serves                                             | Observation relevant to us                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Chatbase**        | Free (50 credits) · Hobby ~$40/mo (500 credits) · Standard ~$150/mo · Pro ~$500/mo · Enterprise custom. Extra credits ~$40/1,000; branding removal is an add-on.          | Self-serve SMB + mid-market; "train on your docs" chatbot | Credit-based pricing; reviewers say **the credit system makes real cost hard to predict**.                                             |
| **Tidio (Lyro AI)** | Base helpdesk plans (Starter ~$24, Growth ~$49–149, Plus from ~$300) **plus** a separate Lyro meter: ~$39/mo for 50 conversations up to ~$700 for 1,000.                  | SMB e-commerce (strong Shopify presence)                  | AI is metered **separately** from the base plan. Tidio itself quotes resolution rates of "75%" on one page and "up to 67%" on another. |
| **Intercom / Fin**  | ~$0.99 per AI "outcome" **plus** seat plans (~$29–132/seat/mo). Possible monthly minimums. Reported: company renamed to Fin; Salesforce agreed to acquire it (June 2026). | Mid-market & enterprise support teams                     | Outcome pricing is powerful, but the minimum spend is high for a 3-person salon. Acquisition may push it further upmarket.             |
| **Botpress**        | Pricing changed in May 2026 to per-conversation. Free (≈100 conversations) · Plus ~$150/mo · Team ~$750/mo (figures conflict across sources).                             | Developers and agencies building custom bots              | Powerful, but a builder/flow tool. **Too technical for a restaurant owner.**                                                           |

Sources: [Chatbase pricing (eesel)](https://www.eesel.ai/blog/chatbase-pricing), [Chatbase pricing (Chatarmin)](https://chatarmin.com/en/blog/chatbase-pricing), [Tidio pricing](https://www.tidio.com/en/pricing), [Lyro pricing (eesel)](https://eesel.ai/blog/lyro-ai-pricing), [Intercom pricing](https://www.intercom.com/pricing), [Fin resolutions (Intercom help)](https://intercom.com/help/en/articles/8205718-fin-resolutions), [Fin pricing (Featurebase)](https://www.featurebase.app/blog/fin-ai-pricing.md), [Botpress pricing (Quiq)](https://quiq.com/blog/botpress-pricing/), [Botpress pricing history (PricingSaaS)](https://pricingsaas.com/companies/botpress).

### What the research supports (verified, with caveats above)

1. Every major competitor meters AI usage, with credits, conversations, or outcomes. Reviewers flag **unpredictable cost** as a pain point for Chatbase.
2. Tidio's entry AI tier (~$39 for 50 conversations) is **low volume** for the price.
3. Botpress targets builders, and Fin is moving toward enterprise. Neither is optimized for a non-technical owner-operator.

### What is my assumption (not verified — needs customer interviews)

- That restaurant, salon, hotel and home-service owners value **predictable flat pricing** more than per-outcome pricing.
- That **lead capture** (quote requests, bookings) is worth more to home-service businesses than deflection.
- That a "set up in ~10 minutes from your website URL" onboarding is a decisive purchase factor.
- That vertical templates meaningfully raise answer quality and activation.

---

## 3. Product positioning statement (draft)

> **For** owner-operated small businesses — starting with e-commerce stores, restaurants, salons/spas, hotels and home-service companies — **who** lose customers and staff time to the same questions asked over and over, **[Product]** is an AI support agent builder that **turns your existing website and documents into a trustworthy support agent in minutes**. **Unlike** credit-metered chatbot builders and enterprise helpdesks, it is **priced predictably**, **answers only from your verified business information and shows its sources**, **hands off to a human when it is unsure**, and **shows you exactly which questions it couldn't answer so you can fix them with one click**. **Revenue** comes from tiered monthly subscriptions sized by agents, conversation volume and team seats, with usage caps that protect margins.

### Differentiation bets (ranked by value ÷ cost to build)

| #   | Bet                                                                                                                                                                                       | Why it matters                                                                                                                         | In MVP?                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| D1  | **Knowledge-gap inbox ("Improve" loop).** Every question the agent couldn't answer from sources becomes a to-do with an "Add answer" button that writes straight into the knowledge base. | Turns failures into training data. This makes Create → … → **Improve** real, and is cheap because we already log retrieval confidence. | **Yes** (simple version)        |
| D2  | **Grounded-or-handoff behaviour with visible sources** in the test console.                                                                                                               | Trust. Owners fear a bot inventing prices or policies.                                                                                 | **Yes**                         |
| D3  | **Vertical starter templates** (system instructions + suggested FAQ checklist + lead fields per industry)                                                                                 | Faster activation and better first answers                                                                                             | **Yes**, for 2 industries first |
| D4  | **Predictable plans** (included conversations, a soft warning at 80%, a hard cap with graceful handoff message, no surprise overage)                                                      | Directly addresses the reported pain point                                                                                             | Phase 5 (designed now)          |
| D5  | **Lead capture as a first-class outcome** (quote request, booking request)                                                                                                                | Measurable revenue value for home services and hotels                                                                                  | Phase 4                         |
| D6  | Integrations (Shopify order status, booking tools, WhatsApp)                                                                                                                              | High value but expensive                                                                                                               | Phase 6                         |

---

## 4. Missing requirements & open questions

These are not covered by the directive, and each one affects design. I've proposed defaults; the ones marked **YOU** are product decisions.

| #   | Gap                                                                                                          | Proposed default                                                                                                                           | Owner                                   |
| --- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Q1  | **Which industry is the MVP's first customer segment?** The directive lists 5 but asks us to prioritize one. | **Home services + e-commerce** templates first. Home services gives the strongest lead-capture ROI; e-commerce has the highest FAQ volume. | **YOU**                                 |
| Q2  | **Default AI model** (this is a margin decision — see §6.4)                                                  | Cheap fast model for customer chat on lower tiers, stronger model on higher tiers                                                          | **YOU**                                 |
| Q3  | Conversation and lead **data retention** default                                                             | Conversations 12 months; leads until deleted by business; purge on account deletion after a 30-day grace period                            | **YOU**                                 |
| Q4  | Free plan or free trial?                                                                                     | 14-day trial, no free tier (protects AI cost)                                                                                              | **YOU**                                 |
| Q5  | **AI disclosure** to website visitors                                                                        | Widget always labels itself as an AI assistant. Some jurisdictions have bot-disclosure laws; confirm with a lawyer before launch.          | Engineering default; legal review later |
| Q6  | Transactional email (verification, handoff alerts)                                                           | A dedicated email provider (e.g. Resend or Postmark). Supabase's built-in mailer is only intended for development (verify current limits). | **YOU** (new paid service, Phase 4)     |
| Q7  | Spam/abuse on the public widget                                                                              | Per-visitor and per-agent rate limits in MVP; add a CAPTCHA (e.g. Cloudflare Turnstile) if abuse appears                                   | Engineering                             |
| Q8  | Multilingual support                                                                                         | Answer in the visitor's language when sources allow; UI English-only at MVP                                                                | Engineering                             |
| Q9  | Website ingestion depth                                                                                      | Single URL + optional sitemap, capped at N pages per plan; respect robots.txt                                                              | Engineering                             |
| Q10 | Hosting region / data residency                                                                              | One region (US) at MVP; document it in SECURITY.md                                                                                         | **YOU** (if EU customers are targeted)  |
| Q11 | Product name and domain                                                                                      | Needed before the landing page and widget branding                                                                                         | **YOU**                                 |
| Q12 | Legal docs: Terms, Privacy Policy, DPA                                                                       | Required before taking payment (Phase 5). I can draft structure but not legal advice.                                                      | **YOU**                                 |

---

## 5. Recommended MVP scope

**MVP goal:** one business can go **Register → Create business → Upload knowledge → Create agent → Test agent → Publish → Receive real customer messages on their website**, with grounded answers and a basic "needs human" flag.

### In the MVP

- Email/password auth, email verification, password reset (Supabase Auth)
- Business (organization) creation with industry + website, **owner role only** (no team invites yet)
- Dashboard with real counts + empty states
- Agent builder: name, tone, instructions, greeting, fallback message, escalation keywords, colors, position; draft → publish → deactivate
- Knowledge base: PDF, DOCX, TXT upload; single URL ingestion; manual FAQ/text entry; status, errors, re-process, delete
- RAG pipeline: extract → chunk → embed → hybrid search
- Test console with streaming answers and **visible sources**
- Embeddable widget (script snippet, origin allowlist, streaming, conversation persistence per visitor)
- Conversations list (read-only transcript view) + "needs human" flag
- Knowledge-gap list (unanswered questions) — D1, simple version
- Usage metering recorded from day one (tokens and cost per org/agent), even before billing
- Platform-level hard safety caps (per-org daily message ceiling) to stop runaway AI spend

### Explicitly NOT in MVP (and why)

| Deferred                                                   | Phase | Reason                                              |
| ---------------------------------------------------------- | ----- | --------------------------------------------------- |
| Human live reply from dashboard, assignment, notifications | 4     | Needs realtime + email provider; MVP flags instead  |
| Lead capture forms                                         | 4     | Builds on handoff UX                                |
| Team invites / roles beyond owner                          | 4     | RBAC is designed into the schema now, UI later      |
| Stripe billing                                             | 5     | No point charging before the core journey is proven |
| Analytics charts, CSV export                               | 4     | Raw counts are enough at MVP                        |
| Admin console                                              | 4–5   | Use Supabase dashboard + SQL for the first pilots   |
| Sitemap crawl, scheduled re-sync                           | 4     | Single URL is enough to prove value                 |
| WhatsApp, email channel, voice, CRM                        | 6     | Expensive; validate demand first                    |

---

## 6. Architecture summary

Full detail lives in [ARCHITECTURE.md](ARCHITECTURE.md). Here is the short version.

```mermaid
flowchart LR
  subgraph Customer website
    W[Chat widget<br/>iframe + loader script]
  end
  subgraph Business owner
    D[Dashboard<br/>Next.js pages]
  end
  subgraph Vercel["Next.js app on Vercel"]
    SA[Server components &<br/>server actions<br/>auth required]
    PUB[Public widget API<br/>/api/widget/*<br/>agent key + origin check]
    ENG[AI engine<br/>retrieval · prompt · provider router]
    ING[Ingestion worker<br/>extract · chunk · embed]
  end
  subgraph Supabase
    AUTH[Auth]
    PG[(Postgres + pgvector<br/>RLS on every tenant table)]
    ST[(Storage<br/>private bucket)]
  end
  subgraph AI providers
    AN[Anthropic]
    OA[OpenAI<br/>chat + embeddings]
  end
  D --> SA
  W --> PUB
  SA --> AUTH
  SA --> PG
  SA --> ST
  SA --> ENG
  PUB --> ENG
  ENG --> PG
  ENG --> AN
  ENG --> OA
  ING --> ST
  ING --> PG
  ING --> OA
```

**Key ideas, in plain language:**

1. **One Next.js app, two front doors.** The dashboard is for logged-in business users, and every query runs as that user so Postgres Row Level Security (RLS) enforces tenant isolation. The widget API is public, but it only accepts a published agent's public key from an allowed website origin, and it can do exactly three things: start a conversation, send a message, and read that conversation's history.
2. **The widget never talks to Supabase directly.** It has no database keys at all. This is the simplest way to guarantee it can't reach private data.
3. **The AI engine is a module, not a service.** It is behind interfaces (`ChatProvider`, `EmbeddingProvider`, `Retriever`) so we can swap or add models without touching the rest of the app. We don't build microservices until scale demands them.
4. **Slow work runs in the background.** Document processing goes through a job table in Postgres. The upload request returns immediately and the dashboard shows "Processing… → Ready / Failed".

### 6.4 AI model cost reality check (estimates — needs your decision)

A typical support turn: ~3,000 input tokens (instructions + 6 knowledge chunks + recent history) and ~300 output tokens. Using Anthropic list prices as of 2026-11:

| Model                                   | Input / Output per 1M tokens | ≈ cost per reply* | 1,000 replies |
| --------------------------------------- | ---------------------------- | ----------------- | ------------- |
| Claude Opus 5.5 (`claude-opus-5-5`)     | $4 / $20                     | ~$0.018           | ~$18          |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | $2 / $10                     | ~$0.009           | ~$9           |
| Claude Haiku 5.5 (`claude-haiku-5-5`)   | $0.10 / $0.50                | ~$0.0005          | ~$0.50        |

\*Before prompt caching, which should cut the repeated instruction portion substantially, and before reasoning tokens, which add output cost. These are back-of-envelope numbers that we will replace with **measured** numbers in M3.

**Implication:** a $29 Starter plan running the top model with ~1,000 replies/month would spend most of its revenue on AI. My recommendation is to make the model **configurable per plan**, use a fast, low-cost model by default for customer chat, and run our evaluation suite (M3.7) to confirm it meets the quality bar before we lock it in. **This is your call.**

---

## 7. Top risks

| #   | Risk                                                                                                                                                                  | Impact              | Mitigation                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Project lives in OneDrive.** Syncing `node_modules` / `.next` (hundreds of thousands of files) causes file locks, slow installs and random build errors on Windows. | High (dev friction) | Move the project to a non-synced folder such as `C:\dev\ai-support-builder`. GitHub becomes the backup. **Needs your approval.** |
| R2  | AI cost outruns subscription revenue                                                                                                                                  | High                | Per-plan model choice, usage metering from day 1, hard caps, prompt caching                                                      |
| R3  | Hallucinated business facts (prices, policies)                                                                                                                        | High (trust)        | Grounded prompt, retrieval threshold → fallback, sources shown, eval suite, gap inbox                                            |
| R4  | Prompt injection via uploaded docs, websites or visitor messages                                                                                                      | High                | Content tagged as untrusted data, no tools with side effects reachable by visitors in MVP, output filters, injection test cases  |
| R5  | Tenant data leak                                                                                                                                                      | Critical            | RLS on every table, `org_id` on every row, server-side checks, automated cross-tenant tests                                      |
| R6  | SSRF via URL ingestion (fetching internal addresses)                                                                                                                  | High                | Block private/link-local IP ranges after DNS resolution, limit redirects, size and time caps                                     |
| R7  | Malicious uploads                                                                                                                                                     | Medium              | MIME + magic-byte check, size limits, parse in isolated function, never serve uploads publicly                                   |
| R8  | Serverless time limits on large PDFs                                                                                                                                  | Medium              | Background jobs with retries; page/size caps per plan; option to move to a dedicated job runner later                            |
| R9  | Public widget abuse (spam, cost attacks)                                                                                                                              | Medium              | Rate limits per visitor/IP/agent, daily org ceilings, optional CAPTCHA                                                           |
| R10 | Dependency/API drift (fast-moving AI SDKs)                                                                                                                            | Medium              | Pin versions, verify docs before use, provider abstraction                                                                       |

---

## 8. Roadmap & first milestone

The full roadmap is in [PROJECT-ROAD-MAP.md](PROJECT-ROAD-MAP.md).

**First implementation milestone (after approval): M2.1 — Project foundation.**
Git repo, Next.js + TypeScript + Tailwind scaffold, lint/typecheck/test tooling, env validation, Supabase project wiring and auth client helpers, design tokens and base components, CI on GitHub Actions. **Done when** `typecheck`, `lint`, `test` and `build` all pass locally and in CI, and a placeholder home page renders.

---

## 9. Decisions needing your approval vs. ones I'll make

### Need your approval (product / cost / irreversible)

1. **A1** — MVP stack as specified (Next.js App Router, TS, Tailwind, Supabase, pgvector, Vercel, Anthropic + OpenAI via abstraction). _Recommended: approve as-is._
2. **A2** — Move the project out of OneDrive (R1) and initialize Git + a **private** GitHub repo.
3. **A3** — MVP scope in §5 (including what is deferred).
4. **A4** — First industries for templates (Q1).
5. **A5** — Default AI model strategy (§6.4 / Q2).
6. **A6** — Embeddings provider: OpenAI embeddings (Anthropic does not offer an embeddings API). Requires an **OpenAI API key** even if chat uses Claude.
7. **A7** — Local development approach: (a) hosted Supabase "dev" project (simplest on Windows Home), or (b) local Supabase via Docker Desktop (closer to production; heavier). _Recommended: (a) now, (b) later for CI._
8. **A8** — Retention defaults (Q3) and trial model (Q4). These can wait until Phase 4/5.

### I'll decide and document in DECISIONS.md (routine engineering)

Folder structure, component library approach (Radix-based primitives styled with Tailwind), validation library (Zod), test frameworks (Vitest + Playwright), chunking parameters, index types, background-job mechanism, error-handling conventions, naming.

### What I need from you before M2.1 can finish

- A **Supabase** account and a new project (free tier is fine for development). Share the project URL and anon key via a local `.env.local` that I'll template, **not** in chat.
- A **GitHub** account/repo (private).
- Before M3 (AI): an **Anthropic API key** and an **OpenAI API key**, stored only in `.env.local` and later in Vercel environment variables.
