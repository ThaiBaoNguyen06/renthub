import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { propertyRequests, propertyRequestStatusHistory, users, wards } from "@/db/schema";
import {
  canEdit,
  canTransition,
  EDITABLE_STATUSES,
  type Actor,
  type RequestAction,
} from "@/domain/property-request";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import type { PropertyRequestInput } from "@/validators/property-request";

const TRANSITION_ERRORS = {
  FORBIDDEN: () => new ForbiddenError(),
  INVALID_STATUS: () => new ConflictError("Không thể thực hiện thao tác này ở trạng thái hiện tại"),
  REASON_REQUIRED: () => new ValidationError("Vui lòng nhập lý do"),
} as const;

async function assertWardExists(wardId: number) {
  const [ward] = await db.select({ id: wards.id }).from(wards).where(eq(wards.id, wardId)).limit(1);
  if (!ward) throw new ValidationError("Phường không hợp lệ");
}

function assertHost(actor: Actor) {
  if (actor.role !== "host") throw new ForbiddenError();
}

/** Load only what the rules need. A Host asking for someone else's request gets "not found". */
async function loadState(requestId: string, actor: Actor) {
  const [row] = await db
    .select({ status: propertyRequests.status, hostId: propertyRequests.hostId, assignedAgentId: propertyRequests.assignedAgentId })
    .from(propertyRequests)
    .where(eq(propertyRequests.id, requestId))
    .limit(1);
  if (!row || (actor.role === "host" && row.hostId !== actor.id)) throw new NotFoundError("Không tìm thấy hồ sơ");
  return row;
}

// ---------- Create / edit ----------

export async function createRequest(actor: Actor, input: PropertyRequestInput) {
  assertHost(actor);
  await assertWardExists(input.wardId);

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(propertyRequests)
      .values({ ...input, hostId: actor.id, status: "pending" }) // owner + status from the server
      .returning({ id: propertyRequests.id });

    await tx.insert(propertyRequestStatusHistory).values({
      requestId: created.id,
      fromStatus: null,
      toStatus: "pending",
      actorId: actor.id,
    });
    return created.id;
  });
}

export async function updateRequest(actor: Actor, requestId: string, input: PropertyRequestInput) {
  assertHost(actor);
  const state = await loadState(requestId, actor);
  if (!canEdit(state, actor)) throw new ConflictError("Hồ sơ không thể chỉnh sửa ở trạng thái hiện tại");
  await assertWardExists(input.wardId);

  // The WHERE repeats the rule, so a status change in between (agent claims) makes this a no-op.
  const updated = await db
    .update(propertyRequests)
    .set(input)
    .where(and(
      eq(propertyRequests.id, requestId),
      eq(propertyRequests.hostId, actor.id),
      inArray(propertyRequests.status, [...EDITABLE_STATUSES]),
    ))
    .returning({ id: propertyRequests.id });
  if (updated.length === 0) throw new ConflictError();
}

// ---------- Status changes (one path for every transition) ----------

async function transition(actor: Actor, requestId: string, action: RequestAction, reason?: string | null) {
  const state = await loadState(requestId, actor);
  const check = canTransition(state, action, actor, reason);
  if (!check.ok) throw TRANSITION_ERRORS[check.error]();

  // Who may write is part of the WHERE: safe even if two people act at the same time.
  const who: SQL =
    actor.role === "host" ? eq(propertyRequests.hostId, actor.id)
    : action === "claim" ? isNull(propertyRequests.assignedAgentId)
    : eq(propertyRequests.assignedAgentId, actor.id);

  await db.transaction(async (tx) => {
    const updated = await tx
      .update(propertyRequests)
      .set({
        status: check.to,
        ...(action === "claim" && { assignedAgentId: actor.id }),
        ...(action === "resubmit" && { submittedAt: sql`now()` }),
      })
      .where(and(eq(propertyRequests.id, requestId), eq(propertyRequests.status, state.status), who))
      .returning({ id: propertyRequests.id });

    if (updated.length === 0) {
      throw new ConflictError(action === "claim" ? "Hồ sơ đã được môi giới khác nhận" : undefined);
    }

    await tx.insert(propertyRequestStatusHistory).values({
      requestId,
      fromStatus: state.status,
      toStatus: check.to,
      actorId: actor.id,
      reason: reason?.trim() || null,
    });
  });
}

export function cancelRequest(actor: Actor, requestId: string) {
  return transition(actor, requestId, "cancel");
}

export function resubmitRequest(actor: Actor, requestId: string) {
  return transition(actor, requestId, "resubmit");
}

// Phase 3 (agent) will add claim / requestChanges / approve / reject on top of transition().

// ---------- Reads for the Host ----------

export async function listMyRequests(actor: Actor) {
  assertHost(actor);
  return db
    .select({
      id: propertyRequests.id,
      title: propertyRequests.title,
      status: propertyRequests.status,
      monthlyPrice: propertyRequests.monthlyPrice,
      wardName: wards.name,
      submittedAt: propertyRequests.submittedAt,
    })
    .from(propertyRequests)
    .innerJoin(wards, eq(wards.id, propertyRequests.wardId))
    .where(eq(propertyRequests.hostId, actor.id))
    .orderBy(desc(propertyRequests.submittedAt));
}

/** One request with its history, or null if missing / not yours. Never returns agent_notes. */
export async function getMyRequest(actor: Actor, requestId: string) {
  assertHost(actor);
  const [request] = await db
    .select({
      id: propertyRequests.id,
      hostId: propertyRequests.hostId,
      assignedAgentId: propertyRequests.assignedAgentId,
      status: propertyRequests.status,
      propertyType: propertyRequests.propertyType,
      title: propertyRequests.title,
      description: propertyRequests.description,
      addressLine: propertyRequests.addressLine,
      wardId: propertyRequests.wardId,
      wardName: wards.name,
      monthlyPrice: propertyRequests.monthlyPrice,
      areaSqm: propertyRequests.areaSqm,
      bedrooms: propertyRequests.bedrooms,
      bathrooms: propertyRequests.bathrooms,
      hostNotes: propertyRequests.hostNotes,
      submittedAt: propertyRequests.submittedAt,
    })
    .from(propertyRequests)
    .innerJoin(wards, eq(wards.id, propertyRequests.wardId))
    .where(and(eq(propertyRequests.id, requestId), eq(propertyRequests.hostId, actor.id)))
    .limit(1);
  if (!request) return null;

  const history = await db
    .select({
      id: propertyRequestStatusHistory.id,
      fromStatus: propertyRequestStatusHistory.fromStatus,
      toStatus: propertyRequestStatusHistory.toStatus,
      reason: propertyRequestStatusHistory.reason,
      createdAt: propertyRequestStatusHistory.createdAt,
      actorName: users.name,
    })
    .from(propertyRequestStatusHistory)
    .innerJoin(users, eq(users.id, propertyRequestStatusHistory.actorId))
    .where(eq(propertyRequestStatusHistory.requestId, requestId))
    .orderBy(asc(propertyRequestStatusHistory.createdAt));

  return { ...request, history };
}

export function listWards() {
  return db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(asc(wards.sortOrder));
}
