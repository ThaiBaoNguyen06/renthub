import "server-only";
import { and, count, desc, eq, exists, gt, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { enquiries, enquiryMessages, listings, propertyRequests, users, viewings, wards } from "@/db/schema";
import { canSendEnquiry, canTransitionEnquiry, type EnquiryAction, type EnquiryStatus } from "@/domain/enquiry";
import type { Actor } from "@/domain/property-request";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { LIVE_STATUSES } from "@/domain/viewing";
import type { EnquiryInput } from "@/validators/enquiry";
import { notifyOtherSide } from "./notification-service";

// Enquiries (spec §5). client_id comes from the session; status from the transition table.
// The Agent who handles an enquiry is the Agent assigned to the listing's Property Request
// (docs/database.md), so every Agent query joins through that.

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const OPEN: EnquiryStatus[] = ["new", "contacted"];

function assertClient(actor: Actor) {
  if (actor.role !== "client") throw new ForbiddenError("Chỉ tài khoản người thuê mới gửi được yêu cầu liên hệ");
}

function assertAgent(actor: Actor) {
  if (actor.role !== "agent") throw new ForbiddenError();
}

// ---------- Conversation summary for the lists (messages: enquiry-message-service.ts) ----------

/** Latest message of the enquiry in the outer query (no row when nobody has replied yet). */
function lastMessage() {
  return db.select({ body: enquiryMessages.body, createdAt: enquiryMessages.createdAt, senderId: enquiryMessages.senderId })
    .from(enquiryMessages).where(eq(enquiryMessages.enquiryId, enquiries.id))
    .orderBy(desc(enquiryMessages.id)).limit(1).as("last_message");
}

/** SQL condition: a message of the outer enquiry that this side has not seen. */
function unreadBy(side: "client" | "agent") {
  return and(
    eq(enquiryMessages.enquiryId, enquiries.id),
    side === "client"
      ? and(ne(enquiryMessages.senderId, enquiries.clientId), gt(enquiryMessages.id, enquiries.clientLastReadId))
      : and(eq(enquiryMessages.senderId, enquiries.clientId), gt(enquiryMessages.id, enquiries.agentLastReadId)),
  );
}

function unreadCount(side: "client" | "agent") {
  return db.select({ n: count().as("n") }).from(enquiryMessages).where(unreadBy(side)).as("unread");
}

const hasUnread = (side: "client" | "agent") =>
  exists(db.select({ id: enquiryMessages.id }).from(enquiryMessages).where(unreadBy(side)));

// ---------- Client ----------

const GATE_MESSAGE = {
  LISTING_NOT_PUBLISHED: "Tin đăng này không còn nhận liên hệ",
  ALREADY_OPEN: "Bạn đã gửi yêu cầu cho tin này, môi giới sẽ liên hệ lại sớm",
  RATE_LIMITED: "Bạn đã gửi quá nhiều yêu cầu, vui lòng thử lại sau một giờ",
} as const;

export async function sendEnquiry(actor: Actor, listingId: string, input: EnquiryInput) {
  return db.transaction(async (tx) => {
    const id = await createEnquiry(tx, actor, listingId, input);
    await notifyOtherSide(tx, actor, id, "enquiry_new");
    return id;
  });
}

/**
 * One Client's submissions run one at a time (double click, two tabs), so the
 * "already open" and rate-limit checks always see the previous insert.
 */
export async function lockClient(tx: Tx, actor: Actor) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`enquiry:${actor.id}`}, 0))`);
}

/** Also used when a Client books a viewing without an open enquiry (viewing-service.ts). The caller notifies the Agent. */
export async function createEnquiry(tx: Tx, actor: Actor, listingId: string, input: EnquiryInput) {
  assertClient(actor);
  await lockClient(tx, actor);

  const [listing] = await tx.select({ status: listings.status }).from(listings).where(eq(listings.id, listingId)).limit(1);
  if (!listing) throw new NotFoundError("Không tìm thấy tin đăng");

  const [[open], [recent]] = await Promise.all([
    tx.select({ n: count() }).from(enquiries).where(and(
      eq(enquiries.clientId, actor.id), eq(enquiries.listingId, listingId), inArray(enquiries.status, OPEN),
    )),
    tx.select({ n: count() }).from(enquiries).where(and(
      eq(enquiries.clientId, actor.id), gt(enquiries.createdAt, sql`now() - interval '1 hour'`),
    )),
  ]);

  const gate = canSendEnquiry({ listingStatus: listing.status, hasOpenOnListing: open.n > 0, sentLastHour: recent.n });
  if (!gate.ok) {
    throw gate.error === "ALREADY_OPEN" ? new ConflictError(GATE_MESSAGE.ALREADY_OPEN) : new ValidationError(GATE_MESSAGE[gate.error]);
  }

  const [row] = await tx.insert(enquiries)
    .values({ listingId, clientId: actor.id, message: input.message, contactPhone: input.contactPhone })
    .returning({ id: enquiries.id });
  return row.id;
}

/** For the form: the Client's phone from their profile, used as the default. */
export async function getProfilePhone(actor: Actor) {
  const [u] = await db.select({ phone: users.phone }).from(users).where(eq(users.id, actor.id)).limit(1);
  return u?.phone ?? "";
}

/** The Client's latest enquiry on one listing (to show "đã gửi" instead of the form). */
export async function getMyEnquiryForListing(actor: Actor, listingId: string) {
  assertClient(actor);
  const [row] = await db
    .select({ id: enquiries.id, status: enquiries.status, createdAt: enquiries.createdAt })
    .from(enquiries)
    .where(and(eq(enquiries.clientId, actor.id), eq(enquiries.listingId, listingId)))
    .orderBy(desc(enquiries.createdAt))
    .limit(1);
  return row ?? null;
}

/** Only the Client's own enquiries, latest activity first. No Agent notes exist, and nothing internal is selected. */
export async function listMyEnquiries(actor: Actor) {
  assertClient(actor);
  const last = lastMessage();
  const unread = unreadCount("client");
  return db
    .select({
      id: enquiries.id, status: enquiries.status, message: enquiries.message, createdAt: enquiries.createdAt,
      lastBody: last.body, lastAt: last.createdAt, lastSenderId: last.senderId, unread: unread.n,
      listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status, wardName: wards.name,
    })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .leftJoinLateral(last, sql`true`)
    .leftJoinLateral(unread, sql`true`)
    .where(eq(enquiries.clientId, actor.id))
    .orderBy(desc(sql`coalesce(${last.createdAt}, ${enquiries.createdAt})`));
}

/** Conversations with something new for this Client (menu badge). */
export async function countClientUnread(actor: Actor) {
  assertClient(actor);
  const [row] = await db.select({ n: count() }).from(enquiries)
    .where(and(eq(enquiries.clientId, actor.id), hasUnread("client")));
  return row.n;
}

// ---------- Agent ----------

/** SQL condition: the enquiry is on a listing whose request is assigned to this Agent. */
export function handledBy(actor: Actor) {
  return inArray(
    enquiries.listingId,
    db.select({ id: listings.id }).from(listings)
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(eq(propertyRequests.assignedAgentId, actor.id)),
  );
}

/** Inbox: enquiries on this Agent's listings, open ones first, latest activity first. */
export async function listAgentEnquiries(actor: Actor, status?: EnquiryStatus) {
  assertAgent(actor);
  const last = lastMessage();
  const unread = unreadCount("agent");
  return db
    .select({
      id: enquiries.id, status: enquiries.status, message: enquiries.message, contactPhone: enquiries.contactPhone,
      createdAt: enquiries.createdAt, clientId: enquiries.clientId,
      lastBody: last.body, lastAt: last.createdAt, lastSenderId: last.senderId, unread: unread.n,
      clientName: users.name, clientEmail: users.email,
      listingId: listings.id, listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status,
    })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(users, eq(users.id, enquiries.clientId))
    .leftJoinLateral(last, sql`true`)
    .leftJoinLateral(unread, sql`true`)
    .where(and(handledBy(actor), status ? eq(enquiries.status, status) : undefined))
    .orderBy(sql`${enquiries.status} = 'closed'`, desc(sql`coalesce(${last.createdAt}, ${enquiries.createdAt})`));
}

/** Counts per status for the inbox tabs and the dashboard badge. */
export async function countAgentEnquiries(actor: Actor) {
  assertAgent(actor);
  const rows = await db.select({ status: enquiries.status, n: count() }).from(enquiries)
    .where(handledBy(actor)).groupBy(enquiries.status);
  const counts: Record<EnquiryStatus, number> = { new: 0, contacted: 0, closed: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/** Conversations waiting for this Agent: never handled, or with an unread message (menu badge). */
export async function countAgentAttention(actor: Actor) {
  assertAgent(actor);
  const [row] = await db.select({ n: count() }).from(enquiries)
    .where(and(handledBy(actor), or(eq(enquiries.status, "new"), hasUnread("agent"))));
  return row.n;
}

/** Status change by hand: transition table + conditional update. (An Agent's first reply uses the same table.) */
export async function changeEnquiryStatus(actor: Actor, enquiryId: string, action: EnquiryAction) {
  assertAgent(actor);
  const [row] = await db.select({ status: enquiries.status }).from(enquiries)
    .where(and(eq(enquiries.id, enquiryId), handledBy(actor))).limit(1);
  if (!row) throw new NotFoundError("Không tìm thấy yêu cầu liên hệ");

  const check = canTransitionEnquiry(row.status, action);
  if (!check.ok) throw new ConflictError("Không thể chuyển yêu cầu sang trạng thái này");

  await db.transaction(async (tx) => {
    const updated = await tx.update(enquiries)
      .set({ status: check.to })
      .where(and(eq(enquiries.id, enquiryId), eq(enquiries.status, row.status), handledBy(actor)))
      .returning({ id: enquiries.id });
    if (updated.length === 0) throw new ConflictError("Yêu cầu đã thay đổi, vui lòng tải lại trang");

    // The update above holds the enquiry row, so no viewing can be booked after this check.
    if (check.to === "closed") {
      const [live] = await tx.select({ id: viewings.id }).from(viewings).where(and(
        eq(viewings.enquiryId, enquiryId), inArray(viewings.status, LIVE_STATUSES), gt(viewings.startsAt, sql`now()`),
      )).limit(1);
      if (live) throw new ConflictError("Còn lịch xem nhà sắp tới, hãy từ chối hoặc huỷ lịch trước khi đóng");
    }
  });
}
