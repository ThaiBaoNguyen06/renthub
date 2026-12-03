# RentHub — Database Design

> Based on [`spec.md`](spec.md). PostgreSQL on Supabase, schema defined with Drizzle in `src/db/schema.ts`.
> This document is the design; `schema.ts` must match it. Change this document first, then the code.

## Overview

| Table | Purpose |
|---|---|
| `users` | All accounts (host, agent, client, admin) |
| `wards` | Lookup of the new (post-2025) wards covering former District 7 |
| `property_requests` | Submissions from Hosts for Agent review |
| `property_request_status_history` | Every status change of a request: who, when, why |
| `listings` | Public posts created by Agents from approved requests |
| `listing_images` | Photos of a listing |
| `enquiries` | Contact requests from Clients on published listings |
| `enquiry_messages` | Messages between the Client and the Agent of an enquiry |
| `saved_listings` | Listings a Client has saved |
| `reports` | Problems a Client reports to the admin |
| `password_resets` | One-time links for setting a new password |
| `admin_actions` | What admins did to accounts and listings: who, when, why |
| `notifications` | What each person is told in the bell and popups |
| `rate_limits` | Attempt counters for every limit in architecture §5 "Abuse" except enquiries (no relations) |

```mermaid
erDiagram
  wards ||--o{ property_requests : "ward_id"
  wards ||--o{ listings : "ward_id"
  users ||--o{ property_requests : "host_id"
  users ||--o{ property_requests : "assigned_agent_id"
  property_requests ||--o{ property_request_status_history : "request_id"
  users ||--o{ property_request_status_history : "actor_id"
  property_requests ||--o| listings : "property_request_id (unique)"
  listings ||--o{ listing_images : "listing_id"
  listings ||--o{ enquiries : "listing_id"
  users ||--o{ enquiries : "client_id"
  enquiries ||--o{ enquiry_messages : "enquiry_id"
  users ||--o{ enquiry_messages : "sender_id"
  users ||--o{ reports : "reporter_id"
  listings |o--o{ reports : "listing_id"
  users ||--o{ password_resets : "user_id"
  users ||--o{ admin_actions : "actor_id, user_id, to_user_id"
  listings |o--o{ admin_actions : "listing_id"
  users |o--o{ reports : "agent_id"
  users ||--o{ saved_listings : "client_id"
  listings ||--o{ saved_listings : "listing_id"
```

## Conventions

- Primary keys: `uuid` with `gen_random_uuid()` default.
- Timestamps: `timestamptz`, `created_at` / `updated_at` default `now()`. `updated_at` is set by the app on every update.
- Money: `bigint`, whole **VND**, monthly rent. No decimals. CHECK `monthly_price > 0`.
- Column names `snake_case` in the DB, `camelCase` in Drizzle.
- Foreign keys use `ON DELETE RESTRICT` unless noted. Users and requests are never hard-deleted in the MVP.

## Enums

| Enum | Values |
|---|---|
| `user_role` | `host`, `agent`, `client`, `admin` |
| `property_type` | `apartment`, `house`, `townhouse`, `villa`, `studio`, `room` |
| `property_request_status` | `pending`, `accepted`, `needs_changes`, `approved`, `rejected`, `cancelled` |
| `listing_status` | `draft`, `published`, `archived` |
| `enquiry_status` | `new`, `contacted`, `closed` |
| `furnishing` | `full`, `basic`, `none` |
| `report_reason` | `false_info`, `scam`, `agent`, `website`, `other` |
| `viewing_status` | `pending`, `proposed`, `confirmed`, `declined`, `cancelled` |
| `report_status` | `new`, `in_progress`, `resolved` |
| `admin_action` | `create_agent`, `edit_agent`, `lock`, `unlock`, `handover`, `reset_link`, `take_down` |
| `notification_kind` | `message`, `enquiry_new`, `viewing_booked`, `viewing_accepted`, `viewing_confirmed`, `viewing_proposed`, `viewing_declined`, `viewing_cancelled`, `request_new`, `request_resubmitted`, `request_cancelled`, `request_accepted`, `request_needs_changes`, `request_approved`, `request_rejected`, `listing_published`, `handover`, `report_new`, `report_resolved` |

## Tables

### `users`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | varchar(100) not null | |
| `email` | varchar(254) not null, **unique** | Stored lowercase |
| `phone` | varchar(20) | |
| `password_hash` | text not null | bcrypt |
| `session_version` | integer not null, default 0 | Copied into the login token. Goes up with every password change and when the account is locked, so older logins stop working |
| `avatar_path` | text | Profile picture in Storage (spec §11, migration 0018), `avatars/<random uuid>.jpg`. null = none |
| `role` | `user_role` not null | Self-registration only allows `host` or `client` |
| `is_active` | boolean not null, default true | False = locked by an admin (spec §9); locked users cannot log in |
| `created_at`, `updated_at` | timestamptz not null | |

### `wards`

Since 1 July 2025 Vietnam has no district level. Addresses use the **new** wards; URLs and page titles still say "Quận 7" because that is what people search for.

| Column | Type | Notes |
|---|---|---|
| `id` | smallint PK (identity) | |
| `name` | varchar(80) not null, **unique** | Official name, e.g. `Tân Hưng` |
| `slug` | varchar(80) not null, **unique** | URL part, e.g. `tan-hung` |
| `former_areas` | text | Old District 7 wards it covers (shown as a hint, helps search), e.g. `Tân Phong, Tân Quy, …` |
| `sort_order` | smallint not null, default 0 | Display order |

Seed data (inserted by a migration): **Tân Thuận, Phú Thuận, Tân Mỹ, Tân Hưng**. ⚠️ Verify names and `former_areas` against Resolution 1685/NQ-UBTVQH15 before launch.

### `property_requests`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `host_id` | uuid not null → `users.id` | Set by the server from the session |
| `assigned_agent_id` | uuid → `users.id` | Null while `pending`; set when an Agent claims it or rejects it directly. An admin handover changes it |
| `status` | `property_request_status` not null, default `pending` | Changed only through the transition service |
| `property_type` | `property_type` not null | |
| `title` | varchar(160) not null | |
| `description` | text | |
| `address_line` | varchar(255) not null | House number + street. **Private** (not copied to the listing automatically) |
| `ward_id` | smallint not null → `wards.id` | |
| `monthly_price` | bigint not null | Expected rent, VND |
| `area_sqm` | integer | |
| `bedrooms` | smallint | |
| `bathrooms` | smallint | |
| `host_notes` | text | Notes for the Agent; internal |
| `deposit_months`, `min_lease_months`, `furnishing`, `available_from`, `amenities` | same types and CHECKs as on `listings` | Entered by the Host, optional (migration 0016). Copied to the draft listing |
| `commission_offer_percent` | smallint, CHECK 1–200 | Host's offer: % of one month's rent, paid once (spec §3); null = to be discussed. Seen by the Host and Agents, never public. Not the same as `commission_amount` |
| `agent_notes` | text | Agent's internal notes; never public |
| `commission_amount` | bigint, CHECK ≥ 0 | VND, entered by the assigned Agent (spec §3 "Commission"). **Private**: only that Agent |
| `commission_received_at` | timestamptz | Set when the Agent marks it received; CHECK: needs an amount |
| `commission_agent_id` | uuid → `users.id` | Whose commission it is. Null = the assigned Agent. Set by a handover when the commission was already received |
| `submitted_at` | timestamptz not null, default now() | Updated on resubmit |
| `created_at`, `updated_at` | timestamptz not null | |

Indexes: `(status)`, `(host_id)`, `(assigned_agent_id)`.

Scope is fixed to former District 7 (HCMC) for the MVP, so there is no `city` column; the ward implies the location.

The reason for "request changes" or "reject" is stored in the history table, not on this row. The UI shows the latest history entry's reason.

### `property_request_status_history`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `request_id` | uuid not null → `property_requests.id` | |
| `from_status` | `property_request_status` | Null for the initial `pending` entry |
| `to_status` | `property_request_status` not null | |
| `actor_id` | uuid not null → `users.id` | Who made the change |
| `reason` | text | **Required** when `to_status` is `needs_changes` or `rejected` (checked in the service + CHECK constraint) |
| `created_at` | timestamptz not null | |

Index: `(request_id, created_at)`.

Written in the **same transaction** as the status update on `property_requests`.

### `listings`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `property_request_id` | uuid not null, **unique** → `property_requests.id` | Enforces max one listing per request |
| `slug` | varchar(200) not null, **unique** | SEO URL: title slug + 6-char id suffix, e.g. `can-ho-2-phong-ngu-phu-my-hung-a1b2c3`. Regenerated when the title changes; old URLs redirect via the id suffix |
| `status` | `listing_status` not null, default `draft` | |
| `property_type` | `property_type` not null | Copied from the request, editable |
| `title` | varchar(160) not null | Public |
| `description` | text | Public |
| `monthly_price` | bigint not null | Public, VND |
| `area_sqm` | integer | |
| `bedrooms` | smallint | |
| `bathrooms` | smallint | |
| `ward_id` | smallint not null → `wards.id` | Public location |
| `street` | varchar(160) | Public location without house number |
| `deposit_months` | smallint, CHECK 0–12 | Rental term, optional |
| `min_lease_months` | smallint, CHECK 1–60 | Rental term, optional |
| `furnishing` | `furnishing` | Rental term, optional |
| `available_from` | date | Rental term, optional; null or a past date = available now |
| `electricity_price` | integer, CHECK 0–100,000 | VND per kWh, optional; null = unknown, 0 = no extra charge (same for the next two) |
| `water_price` | integer, CHECK 0–1,000,000 | VND per `water_unit`, optional |
| `water_unit` | `water_unit` (`m3`, `person`) not null, default `m3` | `person` = per person per month |
| `management_fee` | integer, CHECK 0–100,000,000 | VND per month for the whole home, optional |
| `amenities` | text[] not null, default `'{}'` | CHECK: only the 11 keys in `src/domain/listing-features.ts` (`wifi`, `air_conditioning`, `washing_machine`, `fridge`, `kitchen`, `water_heater`, `balcony`, `elevator`, `parking`, `security`, `pets_allowed`) |
| `published_at` | timestamptz | Set when first published |
| `created_at`, `updated_at` | timestamptz not null | |

Indexes: `(status, published_at desc)`, `(ward_id)`, `(monthly_price)`.

The managing Agent is **not stored** here: it is always `property_requests.assigned_agent_id` of the linked request. This avoids two places disagreeing about who owns the listing.

Publishing requires: `title`, `monthly_price`, `ward_id` filled, and at least one row in `listing_images`. Checked in the service. Rental terms and amenities (added 2026-12-02, migration 0008) and costs (migration 0012) are optional and never block publishing.

### `listing_images`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `listing_id` | uuid not null → `listings.id`, **ON DELETE CASCADE** | |
| `storage_path` | text not null | Path in the Supabase Storage bucket `listing-images`: `<listing_id>/<uuid>.<jpg\|png\|webp>`, chosen by the server |
| `sort_order` | smallint not null, default 0 | First image is the cover |
| `created_at` | timestamptz not null | |

**Photo storage:** Supabase Storage bucket `listing-images` (migration `0006`): public read, max 5 MB per file, JPEG/PNG/WebP only, no `storage.objects` policies. The server creates a signed upload URL per file, the browser PUTs the compressed file, then the server checks the file exists before inserting the row. Max 15 photos per listing (checked in the service). Profile pictures are in the same bucket under `avatars/`; the server uploads those itself, after checking that they are small JPEGs.

Index: `(listing_id, sort_order)`.

### `enquiries`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `listing_id` | uuid not null → `listings.id` | Must be `published` when created |
| `client_id` | uuid not null → `users.id` | Set by the server from the session |
| `message` | text not null | |
| `contact_phone` | varchar(20) | Required by the form (pre-filled from the client's profile phone) |
| `status` | `enquiry_status` not null, default `new` | |
| `client_last_read_id`, `agent_last_read_id` | bigint not null, default 0 | Id of the last message each side has seen. Unread = messages from the other side with a higher id |
| `created_at`, `updated_at` | timestamptz not null | |

Indexes: `(listing_id, status)`, `(client_id)`.

The Agent handling an enquiry is found through `listing → property_request.assigned_agent_id`.

Rules in `src/domain/enquiry.ts`: transitions `new → contacted → closed` only; one open (`new`/`contacted`) enquiry per client and listing; at most 5 enquiries per client per hour. Each client's submissions are serialised with `pg_advisory_xact_lock`, so double submits cannot create duplicates. (Per-IP limiting is left for later: enquiries already require a logged-in client.)

### `enquiry_messages`

The conversation that follows an enquiry (spec §5). `enquiries.message` is the first message and is not copied here.

| Column | Type | Notes |
|---|---|---|
| `id` | bigint PK (identity) | Not a uuid: it is also the polling cursor and the read marker |
| `enquiry_id` | uuid not null → `enquiries.id`, ON DELETE CASCADE | |
| `sender_id` | uuid not null → `users.id` | Set by the server from the session. Sender = the enquiry's client → Client side, anyone else → Agent side |
| `body` | text not null | Plain text. CHECK 1–1000 characters |
| `created_at` | timestamptz not null | |

Index: `(enquiry_id, id)`.

Sending locks the enquiry row (`SELECT … FOR UPDATE`), so within one conversation ids are committed in order: a reader that has seen id N never misses a lower one. The same lock stops a message slipping into an enquiry that is being closed.

### `viewings`

Appointments to see a home (spec §5 "Viewings", migration 0011). Rules in `src/domain/viewing.ts`.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `enquiry_id` | uuid not null → `enquiries.id`, ON DELETE CASCADE | Gives the Client, the listing and (through the request) the Agent; none of them is stored again |
| `starts_at` | timestamptz not null | Overwritten when the Agent proposes another time; the old one stays readable in the conversation |
| `status` | `viewing_status` not null, default `pending` | |
| `reason` | text | Set only by the Agent: why it was declined or cancelled. CHECK: required when `declined` |
| `created_at`, `updated_at` | timestamptz not null | |

Indexes: `(enquiry_id)`, `(status, starts_at)`.

Every change locks the enquiry row first (`SELECT … FOR UPDATE`), so there is never more than one live viewing per enquiry, and the enquiry cannot be closed in between. Confirming also takes `pg_advisory_xact_lock` per Agent before checking for a clash.

### `saved_listings`

| Column | Type | Notes |
|---|---|---|
| `client_id` | uuid not null → `users.id` | |
| `listing_id` | uuid not null → `listings.id`, ON DELETE CASCADE | |
| `created_at` | timestamptz not null | |

Primary key: `(client_id, listing_id)`.

### `reports`

Problems a Client reports to the admin (spec §7, migration 0010). Readable only by the reporter and admins.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `reporter_id` | uuid not null → `users.id` | Set by the server from the session |
| `listing_id` | uuid → `listings.id` | Null for a general report; must be `published` when created |
| `reason` | `report_reason` not null | |
| `agent_id` | uuid → `users.id` | The Agent managing the listing when the report was sent; null without a listing |
| `message` | text not null | CHECK 10–1000 characters |
| `status` | `report_status` not null, default `new` | Changed only by admins: `new → in_progress → resolved` (`src/domain/report.ts`) |
| `admin_note` | text | Internal, admins only. CHECK ≤ 2000 characters |
| `outcome` | text | Set when resolving; the reporter can read it. CHECK ≤ 1000 characters |
| `created_at`, `updated_at` | timestamptz not null | |

Indexes: `(status, created_at)`, `(reporter_id)`, `(agent_id)`.

### `password_resets`

Reset links (spec §8). Rows are kept as a record of who issued a link and whether it was used.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid not null → `users.id`, ON DELETE CASCADE | Whose password |
| `token_hash` | char(64) not null, **unique** | sha256 of the random token. The token itself is only in the link |
| `created_by` | uuid → `users.id` | The admin; null = created from the command line |
| `expires_at` | timestamptz not null | 1 hour after creation; set to now when the link is cancelled |
| `used_at` | timestamptz | Set by the same conditional update that accepts the link, so it works only once |
| `created_at` | timestamptz not null | |

Index: `(user_id)`.

### `admin_actions`

Admin history (spec §9, migration 0015). Rows are only ever inserted, in the same transaction as the change they describe.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `actor_id` | uuid not null → `users.id` | The admin |
| `action` | `admin_action` not null | |
| `user_id` | uuid not null → `users.id` | The account it is about; for `take_down` the listing's Agent |
| `to_user_id` | uuid → `users.id` | `handover` only: the Agent who received the work |
| `item_count` | integer | `handover` only: how many homes moved |
| `listing_id` | uuid → `listings.id` | `take_down` only |
| `reason` | text | CHECK: required for `lock`, `unlock`, `handover` and `take_down`. CHECK ≤ 500 characters |
| `created_at` | timestamptz not null | |

Indexes: `(created_at desc)`, `(user_id)`.

### `notifications`

Bell and popups (spec §10, migration 0017). Written in the same transaction as the event.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid not null → `users.id` ON DELETE CASCADE | Who is told |
| `kind` | `notification_kind` not null | Decides the text and the link (`src/domain/notification.ts`) |
| `target_id` | uuid not null | The enquiry, request or report it is about; for `handover` the previous Agent. No foreign key: it points at different tables, and the page checks access again |
| `subject` | text | Title of the home at that moment, or the number of homes handed over |
| `count` | integer not null, default 1 | How many events this row stands for |
| `read_at` | timestamptz | null = unread |
| `created_at` | timestamptz not null | Time of the latest event |

Indexes: `(user_id, created_at desc)`; unique `(user_id, kind, target_id)` where `read_at is null`, so a repeated event updates the unread row instead of adding one. Rows older than 90 days are deleted opportunistically.

### `rate_limits`

Fixed-window counters behind the limits in architecture §5 "Abuse" (enquiries count their own rows instead). Kept in Postgres because serverless instances share no memory.

| Column | Type | Notes |
|---|---|---|
| `key` | varchar(100) PK | `<action>:<sha256 of email, IP or user id>`, e.g. `login-email:9f2c…`. Never the raw email or IP |
| `window_start` | timestamptz not null, default now() | Start of the current window |
| `count` | integer not null, default 1 | Attempts in the current window |

One atomic `INSERT … ON CONFLICT (key) DO UPDATE` per attempt: the count restarts at 1 once the window has passed. Rows older than a day are deleted opportunistically. No foreign keys; nothing else reads this table.

## How the spec rules map to the database

| Spec rule | Enforced by |
|---|---|
| Host only sees own requests | Every query filters `host_id = session user` |
| Owner / agent / status not settable by users | Service never reads these from the request body; zod input schemas exclude them |
| Only one Agent can claim | `UPDATE property_requests SET status='accepted', assigned_agent_id=$me WHERE id=$id AND status='pending' AND assigned_agent_id IS NULL` — 0 rows updated = someone else won |
| Only one Agent can act on a `pending` request | Direct reject uses the same condition: `SET status='rejected', assigned_agent_id=$me WHERE id=$id AND status='pending' AND assigned_agent_id IS NULL` |
| Only the assigned Agent reviews | Update condition includes `assigned_agent_id = $me` |
| Valid transitions only | One transition map in `services/`; update condition includes the expected current status |
| Reason required for changes/reject | Service check + CHECK constraint on history |
| Status history | Insert into history in the same transaction |
| One listing per request | Unique `listings.property_request_id` |
| Listing only from approved request | Service checks request status inside the create transaction |
| Only published listings are public | Public queries filter `status = 'published'` |
| Only the Client and the managing Agent see a conversation | Every message query goes through the same ownership condition as the enquiry itself |
| One live viewing per Client and listing | One open enquiry per Client and listing + a check under the enquiry row lock |
| No two confirmed viewings at once for an Agent | Check under an advisory lock per Agent |
| A locked or handed-over Agent leaves no work behind | Lock and handover both lock the `users` rows first (`FOR UPDATE`, in id order), so two admins cannot undo each other. A request claimed at that very moment shows up as open work on the locked account |
| Internal notes not public | Notes live only on `property_requests`; public pages read only `listings`, plus the managing Agent's name (`getListingAgent`) |

## Supabase notes

- The app connects to Postgres directly with the `postgres` driver (server side only). The browser never talks to the database.
- **Enable Row Level Security on every table with no policies.** Supabase exposes the `public` schema through its Data API using the public anon key; with RLS on and no policies, that API returns nothing, while our server connection (the `postgres` role) bypasses RLS and works normally.
- Sessions use next-auth JWT, so no sessions table is needed.

## Open questions

- Should listing status changes also be logged in a history table? The spec only requires it for property requests.
- Exact list of property types for District 7 — confirm the `property_type` values.
