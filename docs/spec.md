# RentHub — MVP Specification v1.0

> English version of `output/pdf/RentHub-Dac-ta-MVP-v1.0.pdf` (the Vietnamese original).
> Scope and rules agreed with the project owner. This document describes the product to build, not features already implemented.
> Any scope change must update this document.

## 1. Goals and scope

A rental platform for District 7 that lets Hosts submit property details to Agents, lets Agents review and publish listings, and lets Clients search listings and send contact enquiries.

**Main flow:** Host submits a request → Agent claims it → approves → creates a draft listing → publishes → Client sends an enquiry.

### Roles

| Role | Main permissions |
|---|---|
| **Host** | Submit requests; view their own requests; edit when allowed; cancel before approval. |
| **Agent** | View the queue; claim requests; request changes; approve or reject; manage listings and enquiries. |
| **Client** | View and search public listings; log in to save listings and send enquiries. |

- Guests who are not logged in can still view listings.
- Only Host or Client accounts can self-register. Agent accounts are provisioned separately.
- An **Admin** looks after accounts and problems, not homes (§9).
- **Out of MVP scope:** sales, payments, e-contracts, and advanced maps. Messaging is limited to the Client–Agent conversation in §5.

### Language (added 2026-12-01, confirmed by the project owner)

- Vietnamese is the default. Visitors can switch to English from the header menu (☰); the choice is remembered in a cookie.
- English covers the public pages: header, menu, footer, home, search, listing detail (including the enquiry box), login, register, forgotten password and the 404 page.
- Stays Vietnamese: Host / Agent / Admin / Client dashboards, server validation messages, listing content written by agents, and SEO metadata (titles, descriptions, structured data).

## 2. Two independent objects

- **Property Request:** the submission a Host sends for Agent review.
- **Listing:** the public post managed by an Agent; only visible to the public once published.

Approving a request does **not** mean publishing a listing. The Property Request stays `approved` when its Listing is published.

## 3. Property Request workflow

| Status | Meaning and next actions |
|---|---|
| `pending` | No Agent has claimed it. Agent claims → `accepted`, or rejects it directly → `rejected`. Host can edit or cancel. |
| `accepted` | An Agent is assigned. Agent requests changes → `needs_changes`; approves → `approved`; rejects → `rejected`. Host can cancel. |
| `needs_changes` | Host edits and resubmits → `accepted`, or cancels → `cancelled`. The assigned Agent stays the same. |
| `approved` | Approved. The Agent may create a draft Listing. |
| `rejected` | Rejected; final. The Host may create a new request. |
| `cancelled` | Cancelled by the Host; final. |

```
pending ──reject (without claiming)──▶ rejected

pending ──claim──▶ accepted ──approve──▶ approved
   │                 │  ▲  └──reject──▶ rejected
   │                 │  │
   │      request    │  │ resubmit
   │      changes    ▼  │
   │             needs_changes
   │                 │
   └──── cancel ─────┴──── (also from accepted) ──▶ cancelled
```

### Mandatory rules

- A Host can only view and act on their own requests.
- A Host can submit at most 10 new requests in 24 hours (added 2026-12-02, confirmed by the project owner).
- A Host can only edit content while the status is `pending` or `needs_changes`.
- A Host can cancel while the status is `pending`, `accepted` or `needs_changes`. Final statuses cannot be cancelled.
- Only the Agent who claimed a request can review it.
- Any Agent can reject a `pending` request without claiming it first (added 2026-12-02, confirmed by the project owner). The rejection is final for all Agents, and the Agent who rejected it is recorded as the assigned Agent.
- Requesting changes and rejecting both require a reason.
- If two Agents act on the same `pending` request (claim or reject), only one succeeds.
- The backend controls the owner, assigned Agent and status; users must not be able to set these fields through content data.
- Store a status change history: who made the change, when, and the reason.

### What the Host can add to a request (added 2026-12-02, confirmed by the project owner)

- Rental terms (deposit, minimum lease, furnishing, available-from date) and amenities, with the same choices and limits as on a Listing (§4). All are optional.
- They need no separate approval: the Agent checks them with the rest of the request, and requests changes if something is wrong. They are copied to the draft Listing, where the Agent can still change them. Later Listing edits do not change the request.
- A **commission offer**: a whole percentage (1–200) of one month's rent, paid once. Optional; empty means "to be discussed with the Agent".
- The Host and Agents who can open the request see the offer, so an Agent sees it before claiming. Clients and public pages never do.
- An Agent who disagrees requests changes; the Host edits the offer and resubmits. Approving the request means accepting the offer. The offer follows the same edit rule as the rest of the request, so it is locked while `accepted` and for good once `approved`.

### Commission (added 2026-12-02, confirmed by the project owner)

The Agent writes down the commission agreed for a home when claiming its Property Request, and follows it on the "Hoa hồng" page.

- The amount is in VND and entered by the Agent; no one approves it. It may be left empty when claiming and filled in or changed later.
- When the Host made a commission offer, the claim form starts with that amount. It stays the Agent's own record: changing it does not change the offer, and the Host never sees it.
- Only the assigned Agent sees it. Hosts, Clients, other Agents and public pages never do.
- A commission is **expected** until the Agent marks it as received, which needs an amount and an `approved` request. The date is recorded, and the amount is locked; undoing the mark unlocks it.
- Received commissions can be viewed by month (Vietnam time): this month (default), last month, each of the last 12 months and any older month with a commission, or all. Expected ones have no month and always show.
- Rejected and cancelled requests do not count.
- When an Admin hands a home over to another Agent (§9), an expected commission goes with it. One already received stays with the Agent who received it, and the new Agent does not see it.
- It is a private record only: RentHub does not collect or pay commissions. One commission per Property Request.

## 4. Listing workflow

Lifecycle: `draft → published → archived`.
An `archived` listing can go back to `draft` to be edited and republished.

- A Listing can only be created from an `approved` Property Request.
- MVP: each Property Request has at most one Listing.
- The assigned Agent creates and manages the Listing.
- The Listing stores its own public content: title, description, price, location and photos. Internal notes are never made public.
- A Listing may also store rental terms (deposit in months, minimum lease in months, furnishing, available-from date) and a list of amenities (added 2026-12-02, confirmed by the project owner). All are optional, and none is required to publish.
- A Listing may also store its running costs (added 2026-12-02, confirmed by the project owner): electricity (₫ per kWh), water (₫ per m³ or per person per month) and management fee (₫ per month). All are optional. Empty means unknown, and the public page says to ask the Agent; 0 means no extra charge.
- The public page adds up only what is known for sure: rent + management fee as the fixed monthly amount, and deposit + first month's rent as the amount needed to move in. It never estimates electricity or water use. A Listing with no costs and no deposit shows no cost section.
- The public page shows who manages the Listing: the Agent's name and how many published Listings they manage. Phone and email stay private; Clients reach the Agent through the conversation or a viewing. A disabled Agent is not shown.
- The managing Agent can edit a Listing's content (title, price, size, rooms, description, rental terms, costs, amenities) while it is `draft` or `published` (changed 2026-12-02, confirmed by the project owner). Saving a `published` Listing updates the public page immediately. Photos can only be changed in `draft`. The Host's original Property Request is never changed by these edits.
- A Listing can only be published when all required fields are filled and it has at least one photo.
- Only `published` listings appear on the marketplace; a listing is taken down by archiving it.

### What the Host sees after submitting (added 2026-12-02, confirmed by the project owner)

- The assigned Agent's name and phone number, while the request is `accepted`, `needs_changes` or `approved`.
- The status of the Listing made from their request. Its public content (title, price, cover photo, link) only once it is `published` or `archived`; a `draft` just shows as "being prepared".
- How many Clients have sent an enquiry and how many have saved the Listing. Numbers only: never a Client's name, phone number or messages.
- The Host cannot change the Listing.

## 5. Enquiry workflow

Client logs in → opens a published listing → submits a contact message → the assigned Agent receives it.

Statuses: `new → contacted → closed`.

- A Client can only view their own enquiries.
- An Agent can only handle enquiries for listings they manage.

### Messages (added 2026-12-02, confirmed by the project owner)

Every enquiry is also a conversation between its Client and the Agent who manages the listing. The enquiry text is the first message.

- Only those two people can read or write in it. Hosts, admins, other Clients and other Agents cannot.
- Messages are plain text, at most 1000 characters, at most 20 per minute per person. The sender is set by the server.
- The Agent's first reply moves the enquiry `new → contacted` automatically. The Agent can still mark it by hand (e.g. after a phone call).
- A `closed` enquiry is read-only. The Client can send a new enquiry to continue.
- If the listing is taken down, an open conversation continues.
- New messages appear within about 5 seconds while the conversation is open. Unread messages show as a number in the menus and lists.
- Not included: photos and files, editing or deleting messages, typing indicators, email / Zalo / push notifications (popups on the website: §10), Host–Agent chat.

### Viewings (added 2026-12-02, confirmed by the project owner)

A Client books a time to see the home, from the listing page or from the conversation. Both lead to the same appointment, which belongs to the enquiry: booking without an open enquiry creates one.

| Status | Meaning and next actions |
|---|---|
| `pending` | Waiting for the Agent: confirms → `confirmed`, proposes another time → `proposed`, declines → `declined`. The Client can cancel. |
| `proposed` | The Agent suggested another time: the Client accepts → `confirmed`. Both can cancel. |
| `confirmed` | Agreed. The Agent can still propose another time → `proposed`. Both can cancel. |
| `declined`, `cancelled` | Final. The Client can book again. |

- Nothing can change once the start time has passed. A `confirmed` viewing in the past counts as done; there is no extra status for it.
- Times are Vietnam time, start on the hour or half hour, and last 30 minutes between 8:00 and 20:00 (last start 19:30). They must be at least 2 hours and at most 14 days ahead. The same rules apply to a time the Agent proposes.
- A Client has at most one live viewing (`pending`, `proposed` or `confirmed`, not yet started) per listing, and books only on `published` listings. At most 10 bookings per hour per Client.
- An Agent cannot have two `confirmed` viewings at the same time.
- Declining, and cancelling by the Agent, need a reason, which the Client sees.
- Only the Client and the Agent who manages the listing see a viewing. The status and the people are set by the server.
- Every step writes a message in the conversation, so the usual unread numbers tell the other side.
- An enquiry with a live viewing cannot be closed.
- The exact address is never shown automatically: the Agent sends it in the conversation.
- If the listing is taken down, existing viewings stay; the Agent cancels them if needed.
- Not included: reminders, email / Zalo / push notifications, calendar sync, showing the Agent's free times.

## 6. MVP completion criteria

The following real-world flow must work end to end:

> Host registers → submits a request → Agent requests changes → Host resubmits → Agent approves → creates and publishes a listing → Client finds the listing and sends an enquiry → Agent handles it.

The system must also be verified to block access to other users' data and to block invalid status transitions.

## 7. Reports to the admin (added 2026-12-02, confirmed by the project owner)

A logged-in Client can report a problem to the admin, from the ☰ menu or from a published listing ("Báo cáo tin này", which attaches that listing).

Statuses: `new → in_progress → resolved`.

- A report has a reason (wrong listing information, suspected scam, problem with an agent, website error, other) and a description of 10–1000 characters.
- Only the Client who sent it and admins can see a report. Agents and Hosts never can: the report may be about them.
- Only admins change the status. The sender and the status are set by the server.
- Resolving needs an outcome, which the sender can read on their report page. Admins can also keep an internal note, which only admins see.
- The Agent managing the listing when the report was sent is recorded with it, and stays recorded after a handover.
- At most 5 reports per hour per Client.
- Reporting does not take a listing down by itself. An admin can take the reported listing down from the report, with a reason (§9).
- Not included: photos, replies inside a report.

## 8. Passwords (added 2026-12-02, confirmed by the project owner)

Passwords are stored hashed, so nobody can look one up. A forgotten password is always replaced by a new one.

- **Forgotten password:** "Quên mật khẩu?" on the login page explains how to contact RentHub. After checking who is asking, the admin finds the account and creates a reset link to send them. The user sets the new password; the admin never sees it.
- A reset link works once and expires after 1 hour. Creating a new link, or changing the password, cancels the earlier ones.
- The admin page cannot create links for admin accounts. Those come from a command run by whoever operates the server (`npm run user:reset-link`).
- **Change password:** every logged-in user can change their own, after entering the current one.
- After a reset or a change, every other device is logged out.
- Not included yet: sending the link by email (needs the domain), and verifying email addresses at sign-up.

## 9. Admin area (added 2026-12-02, confirmed by the project owner)

The Admin manages Agents and customers (Clients and Hosts) and handles problems. The admin area has no list of homes or Property Requests.

- **Overview:** reports that are new, in progress, or open for more than 2 days; number of active Agents, Clients and Hosts; accounts created in the last 7 days.
- **Agents and customers:** search by name, email or phone (accents do not matter), filter by status (and by role for customers). An account page shows contact details, the sign-up date and counts; for customers also the reports they sent.
- The Admin creates Agents and can change an Agent's name and phone. Customers' details are not edited.
- **Locking** an account needs a reason. The person is logged out at once and cannot log in; the login page shows its usual error. Unlocking also needs a reason, and does not bring old logins back. Admin accounts cannot be locked here. Accounts are never deleted.
- **Handover:** all of an Agent's open work moves to another active Agent, with a reason: Property Requests that are `accepted`, `needs_changes` or `approved`, with their listings, conversations and viewings. The Admin sees only how many. Rejected and cancelled requests stay with the Agent who handled them.
- An Agent with open work must be handed over before being locked. In an emergency the Admin can tick a box to lock first and hand over afterwards.
- If the new Agent already has a confirmed viewing at the same time as one they receive, both stay and the Admin is told how many clash.
- **Problems:** reports can be filtered by status and reason, the longest waiting first. From a report the Admin can open the Agent's account, or take the listing down with a reason. This is the only place where the Admin sees a home.
- A listing taken down this way is `archived` like any other, so its Agent can reopen it. Lock the Agent to prevent that.
- **History:** creating or editing an Agent, locking, unlocking, handing over, creating a reset link and taking a listing down are recorded: who, when, about whom, and why. Records cannot be changed.
- Not included: reading conversations, logging in as someone else, deleting accounts.

## 10. Notifications (added 2026-12-04, confirmed by the project owner)

A logged-in person is told about new things while RentHub is open: a small popup in the corner, and a bell in the header with the unread number and the latest notifications. Clicking either one opens the page it is about.

| Who | When |
|---|---|
| **Client** | The Agent writes a message; a viewing is confirmed, moved, declined or cancelled; their report is resolved |
| **Agent** | A new enquiry or message on a listing they manage; a Client books, accepts or cancels a viewing; a new request is waiting in the queue (all active Agents); a Host resubmits or cancels a request assigned to them; work is handed over to them |
| **Host** | Their request is accepted, needs changes, is approved or rejected; their listing is published |
| **Admin** | A new report |

- Everyone only sees their own notifications. The recipient and the text are set by the server.
- Popups appear within about 20 seconds and disappear by themselves. While the tab is in the background nothing is shown; coming back to it shows what is new.
- Opening the page a notification is about marks it as read, so there is no popup for the conversation someone is looking at. "Mark all as read" is in the bell.
- Several unread notifications of the same kind about the same thing (such as messages in one conversation) are one notification with a number.
- Once a request leaves the queue, the "new request" notification disappears for every Agent.
- A viewing step also writes a message (§5), but gives one notification, about the viewing.
- The bell shows the latest 20. Notifications are deleted after 90 days.
- Not included: notifications while the website is closed (push, email, Zalo), sounds, choosing which ones to get.

## 11. Profile picture (added 2026-12-04, confirmed by the project owner)

- Every logged-in user can upload, replace or remove their own picture on the account page. Without one, the first letter of their given name is shown.
- The picture is cut to a small square in the browser, which also removes hidden data such as the place it was taken. At most 10 uploads per hour.
- An Agent's picture is public, next to their name on the listings they manage. In a conversation, the Client and the Agent see each other's. Other pictures are only shown to their owner.
- Not included: choosing the part to cut, and admins removing someone's picture.

## Next step

Design the database tables and relationships based on this spec, then implement each feature with tests.
