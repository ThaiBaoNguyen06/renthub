# RentHub — Delivery Roadmap

> Status: **Draft for review**. Architecture: [`architecture.md`](architecture.md). Scope: [`spec.md`](spec.md).
> Each phase ends with something that runs and can be reviewed. Tick boxes as work lands.
> Every phase: `npm run lint`, `npm run build` and its tests pass before moving on.

## Overview

| Phase | Goal | Depends on | Size |
|---|---|---|---|
| 0 | Foundation: DB connected, migrations, CI, project skeleton | — | S |
| 1 | Accounts: register, login, roles, admin creates agents | 0 | M |
| 2 | Host: submit, edit, cancel property requests | 1 | M |
| 3 | Agent: queue, claim, request changes, approve, reject | 2 | M |
| 4 | Listings: create from approved request, photos, publish, archive | 3 | L |
| 5 | Public marketplace + SEO: home, search, ward pages, listing detail | 4 | L |
| 6 | Client: saved listings, enquiries; Agent handles enquiries | 5 | M |
| 7 | Hardening: E2E acceptance flow, security checks, performance | 6 | M |
| 8 | Launch: production env, domain, Search Console | 7 | S |

```mermaid
gantt
  dateFormat X
  axisFormat %s
  section Core
  0 Foundation      :p0, 0, 1
  1 Accounts        :p1, after p0, 2
  2 Host requests   :p2, after p1, 2
  3 Agent review    :p3, after p2, 2
  section Product
  4 Listings        :p4, after p3, 3
  5 Marketplace+SEO :p5, after p4, 3
  6 Enquiries       :p6, after p5, 2
  section Release
  7 Hardening       :p7, after p6, 2
  8 Launch          :p8, after p7, 1
```

(Units are relative effort, not calendar weeks.)

---

## Phase 0 — Foundation

- [x] Decide open items: `wards` table (new wards), `listings.slug`, `users.is_active` → `database.md` + `schema.ts` updated
- [x] Seed migration for `wards` (4 new wards; `former_areas` still to verify)
- [x] Supabase dev project (`oqbfajdloxnendyuwqhv`) + Supabase MCP
- [ ] `DATABASE_URL` in `.env` (owner pastes the connection string)
- [x] `src/db/client.ts` (postgres + drizzle, `prepare: false`)
- [x] Switch to versioned migrations: `db:generate` → `drizzle/`, `db:migrate`
- [x] Apply first migrations to dev DB; RLS enabled on all 8 tables, security advisor clean (only the expected "RLS without policy" info)
- [ ] Folder skeleton per `architecture.md` §4; `lib/errors.ts` (errors.ts done)
- [x] Vitest set up with one passing test
- [ ] GitHub Actions: lint, typecheck, test, build
- [ ] Root layout: `lang="vi"`, base metadata, Vietnamese font subset

**Done when:** CI is green on a PR and the dev DB has all tables.

## Phase 1 — Accounts and access

- [x] next-auth Credentials + JWT; role in token/session
- [x] `getCurrentUser()`, `requireRole()`
- [x] Register page (host or client only), login, logout
- [x] Proxy (`src/proxy.ts`) redirects for `/host`, `/agent`, `/admin`, `/account`
- [x] Admin page: create Agent account
- [x] Seed script: one admin, two agents, one host, one client (dev only)
- [ ] Rate limit login and register
- [ ] Tests: cannot self-register as agent/admin; wrong role is blocked

**Done when:** each role logs in and lands on its own dashboard; others are blocked.

## Phase 2 — Host: property requests

- [x] Domain: request transition table + `canTransition()` with unit tests
- [x] Service: create, update (only `pending`/`needs_changes`), cancel (`pending`/`accepted`/`needs_changes`), resubmit
- [x] History row written in the same transaction for every change
- [x] Pages: my requests list, create form, detail with status + latest reason, edit, cancel
- [ ] Tests: host A cannot read/edit host B's request; edit blocked in wrong status (verified by a manual HTTP script; automate with service tests or Playwright)

**Done when:** a Host can submit, edit and cancel, and history is recorded.

## Phase 3 — Agent: review workflow

- [x] Queue page: `pending` requests
- [x] Claim with conditional update; conflict message if already claimed
- [x] My requests: request changes (reason required), approve, reject (reason required)
- [x] Reject a `pending` request without claiming it first (spec §3, added 2026-12-02)
- [x] Agent workspace in the homepage style: overview, requests, prices; edit published listings and prices in place (spec §4, 2026-12-02)
- [x] Host resubmit → back to `accepted` with the same Agent
- [x] Internal agent notes
- [ ] Tests: two agents claim at once → exactly one wins; non-assigned agent cannot review (verified by a manual HTTP script incl. 8 concurrent claims; automate later)

**Done when:** spec flow "submit → request changes → resubmit → approve" works.

## Phase 4 — Listings

- [x] Supabase Storage bucket + signed upload flow; type/size limits (real upload still to be tested once `SUPABASE_SECRET_KEY` is set)
- [x] Create draft listing from `approved` request (prefill, no private address/notes)
- [x] Edit listing; manage photos (order, cover, delete)
- [x] Publish (required fields + ≥ 1 photo), archive, archived → draft
- [x] Slug generation + uniqueness
- [x] Tests: one listing per request; cannot publish without photo; only assigned agent manages

**Done when:** an Agent can publish a listing with photos.

## Phase 5 — Public marketplace and SEO

- [ ] Design system pass (use `/ui-ux-pro-max` for palette/typography; mobile first)
- [x] Home page: hero search, latest listings, ward links
- [x] Search `/thue-nha-quan-7` with filters (ward, type, price, bedrooms), pagination
- [x] Filter menu (bedrooms, area, furnishing, amenities, move-in date) and sort menu under the search bar (2026-12-02)
- [x] Ward pages `/thue-nha-quan-7/[ward]`
- [x] Listing detail `/nha-cho-thue/[slug]`: gallery, facts, description, enquiry CTA, similar listings
- [x] `generateMetadata`, canonical, Open Graph on every public page
- [x] JSON-LD: `RealEstateListing`, `BreadcrumbList`, `ItemList`, `Organization`
- [x] Archived → "đã gỡ" page (noindex, see architecture §6.5); old slug → 301
- [x] `sitemap.ts`, `robots.ts`, `noindex` on private and filtered pages
- [x] `use cache` + cache tags; `updateTag` on publish/archive/reopen
- [ ] Lighthouse ≥ 90 for Performance, SEO, Accessibility on listing detail (mobile)

**Done when:** a guest finds a published listing via search and Rich Results Test passes.

## Phase 6 — Clients and enquiries

- [x] Save / unsave listing; saved list page
- [x] Enquiry form (login required, rate-limited) on published listings only
- [x] Client: my enquiries
- [x] Agent: enquiries inbox for own listings; `new → contacted → closed`
- [x] Tests: client sees only own enquiries; agent only enquiries on own listings
- [x] Client–Agent messages on each enquiry, unread counts (spec §5 "Messages", added 2026-12-02; migration 0009)
- [x] Viewings: book from the listing or the conversation, Agent confirms / proposes / declines, "Lịch hẹn" pages for both (spec §5 "Viewings", added 2026-12-02; migration 0011)
- [x] Listing page: running costs, move-in amount and the managing Agent (spec §4, added 2026-12-02; migration 0012)
- [x] Commission: entered when claiming a request, "Hoa hồng" page with expected and received totals (spec §3 "Commission", added 2026-12-02; migration 0014)
- [x] Client reports to the admin, admin report list (spec §7, added 2026-12-02; migration 0010)
- [x] Admin area: overview, agents, customers, reports with outcome, locking, handover, history (spec §9, added 2026-12-02; migration 0015)
- [x] Notifications: bell and popups for all roles (spec §10, added 2026-12-04; migration 0017)
- [x] Profile pictures (spec §11, added 2026-12-04; migration 0018)

**Done when:** the full spec §6 flow works manually.

## Phase 7 — Hardening

- [ ] Playwright E2E: full spec §6 acceptance flow — written (`tests/e2e/flow.spec.ts`); passes up to the listing save, final full run not finished (suite takes ~20 min on this machine)
- [x] Playwright: cross-user access attempts and invalid transitions are blocked (`tests/e2e/security.spec.ts`, 7/7)
- [x] Playwright + axe: WCAG A/AA on 7 public pages and keyboard focus (`tests/e2e/a11y.spec.ts`, 8/8)
- [x] Security headers (CSP, HSTS, …); review env vars and bucket permissions
  - CSP keeps `script-src 'unsafe-inline'`: nonces would make every page dynamic and break Partial Prerendering.
- [x] Login / register rate limits (`rate_limits` table, migration 0007)
- [x] Forgotten password (reset link from the admin) and change password (spec §8, migration 0013)
- [ ] Send reset links by email and verify emails at sign-up — waiting for the domain (Q4)
- [x] `/api/health`; server errors logged as JSON lines from `src/instrumentation.ts`
- [ ] Sentry wired (server + client) — waiting for a Sentry DSN from the owner; it plugs into `onRequestError`
- [x] Empty states, error pages (404, 500) in Vietnamese
  - "410 Gone" is served as the 404 page with `noindex`: Next streams pages with status 200, so a real 410 is not possible without making pages dynamic.
- [ ] Accessibility pass (keyboard, labels, contrast)

**Done when:** all tests green; owner sign-off on a preview deploy.

## Phase 8 — Launch

- [ ] Supabase **prod** project (Singapore), backups; run migrations
- [ ] Vercel project, region `sin1`, env vars, custom domain + HTTPS
- [ ] Create real admin account; remove seed data
- [ ] Google Search Console: verify domain, submit sitemap
- [ ] Smoke test production flow
- [ ] Monitor first week: errors, Core Web Vitals, indexing coverage

**Done when:** RentHub is live and the sitemap is accepted by Google.

---

## Owner decisions

| # | Question | Decision |
|---|---|---|
| Q1 | Hosting | ✅ **Vercel** |
| Q2 | Ward model | ✅ **New post-2025 wards** (`wards` table); URLs/titles keep "Quận 7" |
| Q3 | Admin can disable accounts | ✅ **Yes** (`users.is_active`) |
| Q4 | Domain name | ⏳ Not bought yet. Use the free `*.vercel.app` URL for previews; **buy the domain before Phase 8** and only submit the real domain to Google (moving domains after indexing loses ranking time) |
| Q5 | Email notifications in MVP | ✅ **No** — users check status in their dashboards; revisit after launch |
