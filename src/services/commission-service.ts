import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { listings, propertyRequests, wards } from "@/db/schema";
import { COMMISSION_STATUSES } from "@/domain/commission";
import type { Actor } from "@/domain/property-request";
import { ConflictError, ForbiddenError } from "@/lib/errors";

// Private to the assigned Agent (spec §3 "Commission"): every query filters on it.
function assertAgent(actor: Actor) {
  if (actor.role !== "agent") throw new ForbiddenError();
}

const mine = (actor: Actor) => and(
  // After a handover, a received commission stays with the Agent who received it (spec §9).
  eq(sql`coalesce(${propertyRequests.commissionAgentId}, ${propertyRequests.assignedAgentId})`, actor.id),
  inArray(propertyRequests.status, [...COMMISSION_STATUSES]),
);

/** Not received yet first, then the latest received. Once there is a listing, its content is the current one. */
export function listCommissions(actor: Actor) {
  assertAgent(actor);
  return db
    .select({
      id: propertyRequests.id,
      status: propertyRequests.status,
      listingStatus: listings.status,
      title: sql<string>`coalesce(${listings.title}, ${propertyRequests.title})`,
      monthlyPrice: sql<number>`coalesce(${listings.monthlyPrice}, ${propertyRequests.monthlyPrice})`.mapWith(Number),
      wardName: wards.name,
      amount: propertyRequests.commissionAmount,
      receivedAt: propertyRequests.commissionReceivedAt,
      // Months in Vietnam time, whatever the server's time zone.
      receivedThisMonth: sql<boolean>`coalesce(
        date_trunc('month', ${propertyRequests.commissionReceivedAt} at time zone 'Asia/Ho_Chi_Minh')
          = date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh'), false)`,
    })
    .from(propertyRequests)
    .leftJoin(listings, eq(listings.propertyRequestId, propertyRequests.id))
    .innerJoin(wards, eq(wards.id, sql`coalesce(${listings.wardId}, ${propertyRequests.wardId})`))
    .where(mine(actor))
    .orderBy(sql`${propertyRequests.commissionReceivedAt} desc nulls first`, desc(propertyRequests.submittedAt));
}

/** Locked once received: undo that first. */
export async function saveCommission(actor: Actor, requestId: string, amount: number | null) {
  assertAgent(actor);
  const updated = await db
    .update(propertyRequests)
    .set({ commissionAmount: amount })
    .where(and(eq(propertyRequests.id, requestId), mine(actor), isNull(propertyRequests.commissionReceivedAt)))
    .returning({ id: propertyRequests.id });
  if (updated.length === 0) throw new ConflictError("Không thể sửa hoa hồng này, vui lòng tải lại trang");
}

export async function setCommissionReceived(actor: Actor, requestId: string, received: boolean) {
  assertAgent(actor);
  const allowed = received
    ? and(eq(propertyRequests.status, "approved"), isNotNull(propertyRequests.commissionAmount), isNull(propertyRequests.commissionReceivedAt))
    : isNotNull(propertyRequests.commissionReceivedAt);
  const updated = await db
    .update(propertyRequests)
    .set({ commissionReceivedAt: received ? sql`now()` : null })
    .where(and(eq(propertyRequests.id, requestId), mine(actor), allowed))
    .returning({ id: propertyRequests.id });
  if (updated.length === 0) {
    throw new ConflictError(received ? "Cần hồ sơ đã duyệt và số tiền hoa hồng đã lưu" : undefined);
  }
}
