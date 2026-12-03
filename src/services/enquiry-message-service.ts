import "server-only";
import { and, asc, desc, eq, gt, lt, lte, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { enquiries, enquiryMessages, listings, propertyRequests, users } from "@/db/schema";
import { canTransitionEnquiry, messageEffect, type EnquiryStatus } from "@/domain/enquiry";
import type { Actor } from "@/domain/property-request";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { hit, LIMITS } from "@/lib/rate-limit";
import { handledBy, type Tx } from "./enquiry-service";
import { notifyOtherSide } from "./notification-service";

// The conversation on an enquiry (spec §5 "Messages"). Only two people ever get in:
// the Client who sent it and the Agent who manages the listing. Every query goes through visibleTo().

/** What the browser gets: no user ids, and the time already formatted (Vietnam time). */
export type ChatMessage = { id: number; body: string; mine: boolean; time: string };

const HISTORY_LIMIT = 500;
const POLL_LIMIT = 200;

export function sideOf(actor: Actor): "client" | "agent" {
  if (actor.role !== "client" && actor.role !== "agent") throw new ForbiddenError();
  return actor.role;
}

export function visibleTo(actor: Actor) {
  return sideOf(actor) === "client" ? eq(enquiries.clientId, actor.id) : handledBy(actor);
}

const columns = {
  id: enquiryMessages.id, body: enquiryMessages.body,
  senderId: enquiryMessages.senderId, createdAt: enquiryMessages.createdAt,
};

/** "Mine" is about the side, not the person: it stays right if another Agent takes over. */
function toChatMessage(actor: Actor, clientId: string, m: { id: number; body: string; senderId: string; createdAt: Date }): ChatMessage {
  return { id: m.id, body: m.body, mine: (m.senderId === clientId) === (actor.role === "client"), time: formatDateTime(m.createdAt) };
}

/** The conversation page. Null when it does not exist or belongs to someone else. */
export async function getConversation(actor: Actor, enquiryId: string) {
  const [row] = await db
    .select({
      id: enquiries.id, status: enquiries.status, message: enquiries.message, createdAt: enquiries.createdAt,
      clientId: enquiries.clientId, contactPhone: enquiries.contactPhone,
      listingId: listings.id, listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status,
      monthlyPrice: listings.monthlyPrice, agentId: propertyRequests.assignedAgentId,
    })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
    .where(and(eq(enquiries.id, enquiryId), visibleTo(actor)))
    .limit(1);
  if (!row) return null;

  const { clientId, agentId, message, createdAt, ...enquiry } = row;
  const otherId = actor.role === "client" ? agentId : clientId;
  const [messages, [other]] = await Promise.all([
    db.select(columns).from(enquiryMessages).where(eq(enquiryMessages.enquiryId, enquiryId))
      .orderBy(desc(enquiryMessages.id)).limit(HISTORY_LIMIT),
    otherId ? db.select({ name: users.name, avatarPath: users.avatarPath }).from(users).where(eq(users.id, otherId)).limit(1) : [],
  ]);

  // The enquiry text opens the conversation; id 0 sorts before every real message.
  const first: ChatMessage = { id: 0, body: message, mine: actor.role === "client", time: formatDateTime(createdAt) };
  return {
    ...enquiry,
    otherName: other?.name ?? "Môi giới RentHub",
    otherAvatar: other?.avatarPath ?? null,
    messages: [first, ...messages.reverse().map((m) => toChatMessage(actor, clientId, m))],
    truncated: messages.length === HISTORY_LIMIT,
  };
}

/**
 * Writes one message inside a transaction that has already locked the enquiry row.
 * Also used for viewing updates (viewing-service.ts), which do not count towards the message limit.
 */
export async function postMessage(tx: Tx, actor: Actor, enquiryId: string, current: EnquiryStatus, body: string) {
  const effect = messageEffect(current, sideOf(actor));
  if (!effect.ok) throw new ConflictError("Yêu cầu này đã đóng, không thể nhắn thêm");

  // clock_timestamp(): now() is when the transaction began, before waiting for the lock.
  const [message] = await tx.insert(enquiryMessages)
    .values({ enquiryId, senderId: actor.id, body, createdAt: sql`clock_timestamp()` }).returning(columns);

  let status: EnquiryStatus = current;
  if (effect.action) {
    const check = canTransitionEnquiry(current, effect.action);
    if (!check.ok) throw new ConflictError("Yêu cầu đã thay đổi, vui lòng tải lại trang");
    status = check.to;
    await tx.update(enquiries).set({ status }).where(eq(enquiries.id, enquiryId));
  }
  return { message, statusChanged: status !== current };
}

export async function sendMessage(actor: Actor, enquiryId: string, body: string) {
  // Ownership first, so a stranger learns nothing and uses up no quota.
  const [own] = await db.select({ id: enquiries.id }).from(enquiries)
    .where(and(eq(enquiries.id, enquiryId), visibleTo(actor))).limit(1);
  if (!own) throw new NotFoundError("Không tìm thấy cuộc trò chuyện");
  if (!(await hit(LIMITS.enquiryMessage, actor.id))) {
    throw new ValidationError("Bạn nhắn quá nhanh, vui lòng đợi một phút rồi thử lại");
  }

  return db.transaction(async (tx) => {
    // Lock the enquiry: ids are committed in order within a conversation (the polling cursor
    // relies on it), and nobody can close it between the check and the insert.
    const [row] = await tx.select({ status: enquiries.status, clientId: enquiries.clientId }).from(enquiries)
      .where(and(eq(enquiries.id, enquiryId), visibleTo(actor))).for("update");
    if (!row) throw new NotFoundError("Không tìm thấy cuộc trò chuyện");

    const { message, statusChanged } = await postMessage(tx, actor, enquiryId, row.status, body);
    await notifyOtherSide(tx, actor, enquiryId, "message");
    return { message: toChatMessage(actor, row.clientId, message), statusChanged };
  });
}

/**
 * One poll: marks everything up to `after` as read by this side (the browser only passes ids
 * it has shown) and returns what is newer. `marked` tells the page its unread badges are stale.
 */
export async function pollMessages(actor: Actor, enquiryId: string, after: number) {
  const side = sideOf(actor);
  const [row] = await db.select({ status: enquiries.status, clientId: enquiries.clientId }).from(enquiries)
    .where(and(eq(enquiries.id, enquiryId), visibleTo(actor))).limit(1);
  if (!row) throw new NotFoundError("Không tìm thấy cuộc trò chuyện");

  // Never mark past the last real message, whatever number the browser sent.
  const [seen] = await db.select({ id: enquiryMessages.id }).from(enquiryMessages)
    .where(and(eq(enquiryMessages.enquiryId, enquiryId), lte(enquiryMessages.id, after)))
    .orderBy(desc(enquiryMessages.id)).limit(1);
  let marked = false;
  if (seen) {
    const column = side === "client" ? enquiries.clientLastReadId : enquiries.agentLastReadId;
    const updated = await db.update(enquiries)
      .set({
        ...(side === "client" ? { clientLastReadId: seen.id } : { agentLastReadId: seen.id }),
        updatedAt: sql`${enquiries.updatedAt}`, // reading is not a change to the enquiry
      })
      .where(and(eq(enquiries.id, enquiryId), lt(column, seen.id)))
      .returning({ id: enquiries.id });
    marked = updated.length > 0;
  }

  const messages = await db.select(columns).from(enquiryMessages)
    .where(and(eq(enquiryMessages.enquiryId, enquiryId), gt(enquiryMessages.id, after)))
    .orderBy(asc(enquiryMessages.id)).limit(POLL_LIMIT);
  return { status: row.status, marked, messages: messages.map((m) => toChatMessage(actor, row.clientId, m)) };
}
