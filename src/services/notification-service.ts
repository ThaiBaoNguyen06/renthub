import "server-only";
import { and, count, desc, eq, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { enquiries, listings, notifications, propertyRequests, users } from "@/db/schema";
import { notificationHref, type NotificationKind } from "@/domain/notification";
import type { Actor } from "@/domain/property-request";
import { formatDateTime } from "@/lib/format";

// Notifications (spec §10). The services that change something call notify…() inside their own
// transaction: no event without its notification, and no notification for a change that failed.

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const LATEST = 20;
const KEEP_DAYS = 90;

/** `at` is in milliseconds: the browser compares it with the latest popup it has shown. */
export type NotificationItem = {
  id: string; kind: NotificationKind; subject: string | null; count: number;
  href: string; at: number; time: string; read: boolean;
};
export type NotificationFeed = { unread: number; items: NotificationItem[] };

// ---------- Writing ----------

/** An unread notification of the same kind about the same thing is updated instead of repeated. */
export async function notify(tx: Tx, userIds: string[], kind: NotificationKind, targetId: string, subject: string | null) {
  if (userIds.length === 0) return;
  const now = sql`clock_timestamp()`; // now() is when the transaction began, before waiting for locks
  await tx.insert(notifications)
    .values(userIds.map((userId) => ({ userId, kind, targetId, subject, createdAt: now })))
    .onConflictDoUpdate({
      target: [notifications.userId, notifications.kind, notifications.targetId],
      targetWhere: sql`read_at is null`,
      set: { count: sql`${notifications.count} + 1`, subject, createdAt: now },
    });
}

/** Every active account with this role (the request queue, reports). */
export async function notifyRole(tx: Tx, role: "agent" | "admin", kind: NotificationKind, targetId: string, subject: string | null) {
  const people = await tx.select({ id: users.id }).from(users).where(and(eq(users.role, role), eq(users.isActive, true)));
  await notify(tx, people.map((p) => p.id), kind, targetId, subject);
}

/** The other person in a conversation: the Client, or the Agent who manages the listing now. */
export async function notifyOtherSide(tx: Tx, actor: Actor, enquiryId: string, kind: NotificationKind) {
  const [row] = await tx
    .select({ clientId: enquiries.clientId, agentId: propertyRequests.assignedAgentId, title: listings.title })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
    .where(eq(enquiries.id, enquiryId));
  const to = actor.role === "client" ? row?.agentId : row?.clientId;
  if (to) await notify(tx, [to], kind, enquiryId, row.title);
}

/** The request left the queue: there is nothing left to claim, for anyone. */
export async function clearQueueNotifications(tx: Tx, requestId: string) {
  await tx.delete(notifications).where(and(eq(notifications.kind, "request_new"), eq(notifications.targetId, requestId)));
}

/** After a handover the previous Agent can no longer open what these are about. The queue is still theirs to see. */
export async function clearWorkNotifications(tx: Tx, agentId: string) {
  await tx.delete(notifications).where(and(eq(notifications.userId, agentId), ne(notifications.kind, "request_new")));
}

// ---------- Reading ----------

/** The bell of this person, after marking some (or all) of their notifications as read. */
export async function getNotifications(actor: Actor, read: string[] | "all" = []): Promise<NotificationFeed> {
  const unreadOfMine = and(eq(notifications.userId, actor.id), isNull(notifications.readAt));
  if (read === "all" || read.length > 0) {
    await db.update(notifications).set({ readAt: sql`now()` })
      .where(and(unreadOfMine, read === "all" ? undefined : inArray(notifications.id, read)));
  }
  if (Math.random() < 0.001) {
    await db.delete(notifications).where(lt(notifications.createdAt, sql`now() - make_interval(days => ${KEEP_DAYS})`));
  }

  const [[unread], rows] = await Promise.all([
    db.select({ n: count() }).from(notifications).where(unreadOfMine),
    db.select().from(notifications).where(eq(notifications.userId, actor.id)).orderBy(desc(notifications.createdAt)).limit(LATEST),
  ]);
  return {
    unread: unread.n,
    items: rows.map((n) => ({
      id: n.id, kind: n.kind, subject: n.subject, count: n.count, href: notificationHref(n.kind, actor.role, n.targetId),
      at: n.createdAt.getTime(), time: formatDateTime(n.createdAt), read: n.readAt !== null,
    })),
  };
}
