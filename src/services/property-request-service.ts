import "server-only";
import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import {
  enquiries, listingImages, listings, propertyRequests, propertyRequestStatusHistory, savedListings, users, wards,
} from "@/db/schema";
import type { NotificationKind } from "@/domain/notification";
import {
  canEdit,
  canTransition,
  EDITABLE_STATUSES,
  type Actor,
  type RequestAction,
  type RequestStatus,
} from "@/domain/property-request";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hit, LIMITS } from "@/lib/rate-limit";
import type { PropertyRequestInput } from "@/validators/property-request";
import { clearQueueNotifications, notify, notifyRole } from "./notification-service";

const TAKEN_MESSAGE = "Hồ sơ đã được môi giới khác xử lý";

/** Who hears about each step (spec §10): the Host about the Agent's decisions, the assigned Agent about the Host's. */
const STEP_NOTIFICATION: Record<RequestAction, NotificationKind> = {
  claim: "request_accepted", request_changes: "request_needs_changes", approve: "request_approved", reject: "request_rejected",
  resubmit: "request_resubmitted", cancel: "request_cancelled",
};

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

/**
 * Load only what the rules need. Someone who may not see the request gets "not found":
 * a Host sees only their own; an Agent sees unclaimed ones and the ones assigned to them.
 */
async function loadState(requestId: string, actor: Actor, action?: RequestAction) {
  const [row] = await db
    .select({ status: propertyRequests.status, hostId: propertyRequests.hostId, assignedAgentId: propertyRequests.assignedAgentId })
    .from(propertyRequests)
    .where(eq(propertyRequests.id, requestId))
    .limit(1);
  const notFound = () => new NotFoundError("Không tìm thấy hồ sơ");
  if (!row) throw notFound();
  if (actor.role === "host" && row.hostId !== actor.id) throw notFound();
  if (actor.role === "agent" && row.assignedAgentId !== null && row.assignedAgentId !== actor.id) {
    // The agent just saw it in the queue; tell them plainly that someone was faster.
    if (action === "claim" || action === "reject") throw new ConflictError(TAKEN_MESSAGE);
    throw notFound();
  }
  if (actor.role !== "host" && actor.role !== "agent") throw new ForbiddenError();
  return row;
}

// ---------- Create / edit ----------

export async function createRequest(actor: Actor, input: PropertyRequestInput) {
  assertHost(actor);
  await assertWardExists(input.wardId);
  if (!(await hit(LIMITS.propertyRequest, actor.id))) {
    throw new ValidationError("Bạn đã gửi quá nhiều hồ sơ trong 24 giờ qua, vui lòng thử lại vào ngày mai");
  }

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
    await notifyRole(tx, "agent", "request_new", created.id, input.title);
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

async function transition(actor: Actor, requestId: string, action: RequestAction, reason?: string | null, commissionAmount?: number | null) {
  const state = await loadState(requestId, actor, action);
  const check = canTransition(state, action, actor, reason);
  if (!check.ok) throw TRANSITION_ERRORS[check.error]();

  // Claiming, or rejecting straight from the queue, makes this Agent the assigned one (spec §3).
  const takes = actor.role === "agent" && state.assignedAgentId === null;

  // Who may write is part of the WHERE: safe even if two people act at the same time.
  const who: SQL =
    actor.role === "host" ? eq(propertyRequests.hostId, actor.id)
    : takes ? isNull(propertyRequests.assignedAgentId)
    : eq(propertyRequests.assignedAgentId, actor.id);

  await db.transaction(async (tx) => {
    const updated = await tx
      .update(propertyRequests)
      .set({
        status: check.to,
        ...(takes && { assignedAgentId: actor.id }),
        ...(action === "claim" && { commissionAmount }),
        ...(action === "resubmit" && { submittedAt: sql`now()` }),
      })
      .where(and(eq(propertyRequests.id, requestId), eq(propertyRequests.status, state.status), who))
      .returning({ title: propertyRequests.title });

    if (updated.length === 0) {
      throw new ConflictError(takes ? TAKEN_MESSAGE : undefined);
    }

    await tx.insert(propertyRequestStatusHistory).values({
      requestId,
      fromStatus: state.status,
      toStatus: check.to,
      actorId: actor.id,
      reason: reason?.trim() || null,
    });

    if (state.status === "pending") await clearQueueNotifications(tx, requestId);
    const to = actor.role === "host" ? state.assignedAgentId : state.hostId;
    if (to) await notify(tx, [to], STEP_NOTIFICATION[action], requestId, updated[0].title);
  });
}

export function cancelRequest(actor: Actor, requestId: string) {
  return transition(actor, requestId, "cancel");
}

export function resubmitRequest(actor: Actor, requestId: string) {
  return transition(actor, requestId, "resubmit");
}

// ---------- Agent (Phase 3) ----------

function assertAgent(actor: Actor) {
  if (actor.role !== "agent") throw new ForbiddenError();
}

/** The commission is optional here and can be changed later (commission-service). */
export function claimRequest(actor: Actor, requestId: string, commissionAmount: number | null = null) {
  assertAgent(actor);
  return transition(actor, requestId, "claim", null, commissionAmount);
}

export function requestChanges(actor: Actor, requestId: string, reason: string) {
  assertAgent(actor);
  return transition(actor, requestId, "request_changes", reason);
}

export function approveRequest(actor: Actor, requestId: string) {
  assertAgent(actor);
  return transition(actor, requestId, "approve");
}

export function rejectRequest(actor: Actor, requestId: string, reason: string) {
  assertAgent(actor);
  return transition(actor, requestId, "reject", reason);
}

/** Internal notes: only the assigned Agent can write them; never shown to the Host or the public. */
export async function updateAgentNotes(actor: Actor, requestId: string, notes: string | null) {
  assertAgent(actor);
  const updated = await db
    .update(propertyRequests)
    .set({ agentNotes: notes })
    .where(and(eq(propertyRequests.id, requestId), eq(propertyRequests.assignedAgentId, actor.id)))
    .returning({ id: propertyRequests.id });
  if (updated.length === 0) throw new NotFoundError("Không tìm thấy hồ sơ");
}

const summaryColumns = {
  id: propertyRequests.id,
  title: propertyRequests.title,
  status: propertyRequests.status,
  propertyType: propertyRequests.propertyType,
  monthlyPrice: propertyRequests.monthlyPrice,
  areaSqm: propertyRequests.areaSqm,
  bedrooms: propertyRequests.bedrooms,
  wardId: propertyRequests.wardId,
  submittedAt: propertyRequests.submittedAt,
};

/** Queue: unclaimed requests, oldest first (first come, first served). */
export function listQueue(actor: Actor) {
  assertAgent(actor);
  return db
    .select(summaryColumns)
    .from(propertyRequests)
    .where(and(eq(propertyRequests.status, "pending"), isNull(propertyRequests.assignedAgentId)))
    .orderBy(asc(propertyRequests.submittedAt));
}

/** Requests assigned to this Agent with their listing (if any), most recently changed first. */
export function listAssigned(actor: Actor) {
  assertAgent(actor);
  return db
    .select({
      ...summaryColumns,
      listing: {
        status: listings.status,
        title: listings.title,
        propertyType: listings.propertyType,
        monthlyPrice: listings.monthlyPrice,
        areaSqm: listings.areaSqm,
        bedrooms: listings.bedrooms,
        wardId: listings.wardId,
      },
      coverPath: sql<string | null>`(
        select ${listingImages.storagePath} from ${listingImages}
        where ${listingImages.listingId} = ${listings.id}
        order by ${listingImages.sortOrder} limit 1)`,
    })
    .from(propertyRequests)
    .leftJoin(listings, eq(listings.propertyRequestId, propertyRequests.id))
    .where(eq(propertyRequests.assignedAgentId, actor.id))
    .orderBy(desc(propertyRequests.updatedAt));
}

/** Full request for an Agent: unclaimed or assigned to them. Host contact only once they own it. */
export async function getRequestForAgent(actor: Actor, requestId: string) {
  assertAgent(actor);
  const [request] = await db
    .select({
      ...detailColumns,
      agentNotes: propertyRequests.agentNotes,
      commissionAmount: propertyRequests.commissionAmount,
      commissionAgentId: propertyRequests.commissionAgentId,
      hostName: users.name,
      hostEmail: users.email,
      hostPhone: users.phone,
    })
    .from(propertyRequests)
    .innerJoin(wards, eq(wards.id, propertyRequests.wardId))
    .innerJoin(users, eq(users.id, propertyRequests.hostId))
    .where(and(
      eq(propertyRequests.id, requestId),
      or(isNull(propertyRequests.assignedAgentId), eq(propertyRequests.assignedAgentId, actor.id)),
    ))
    .limit(1);
  if (!request) return null;

  const mine = request.assignedAgentId === actor.id;
  const { hostName, hostEmail, hostPhone, agentNotes, commissionAmount, commissionAgentId, ...rest } = request;
  return {
    ...rest,
    host: mine ? { name: hostName, email: hostEmail, phone: hostPhone } : null,
    agentNotes: mine ? agentNotes : null,
    commissionAmount: mine && (commissionAgentId ?? actor.id) === actor.id ? commissionAmount : null,
    history: await loadHistory(requestId),
  };
}

// ---------- Reads for the Host ----------

/**
 * The Host's requests (or just one), each with its Agent, listing and interest (spec §4).
 * Interest is two numbers; nothing about the Clients themselves is selected.
 */
export async function listMyRequests(actor: Actor, requestId?: string) {
  assertHost(actor);
  const rows = await db
    .select({
      id: propertyRequests.id,
      title: propertyRequests.title,
      status: propertyRequests.status,
      propertyType: propertyRequests.propertyType,
      monthlyPrice: propertyRequests.monthlyPrice,
      wardName: wards.name,
      submittedAt: propertyRequests.submittedAt,
      agentName: users.name,
      agentPhone: users.phone,
      listing: {
        status: listings.status,
        title: listings.title,
        slug: listings.slug,
        monthlyPrice: listings.monthlyPrice,
      },
      coverPath: sql<string | null>`(
        select ${listingImages.storagePath} from ${listingImages}
        where ${listingImages.listingId} = ${listings.id}
        order by ${listingImages.sortOrder}, ${listingImages.createdAt} limit 1)`,
      enquirers: sql<number>`(
        select count(distinct ${enquiries.clientId})::int from ${enquiries}
        where ${enquiries.listingId} = ${listings.id})`,
      saves: sql<number>`(
        select count(*)::int from ${savedListings}
        where ${savedListings.listingId} = ${listings.id})`,
    })
    .from(propertyRequests)
    .innerJoin(wards, eq(wards.id, propertyRequests.wardId))
    .leftJoin(users, eq(users.id, propertyRequests.assignedAgentId))
    .leftJoin(listings, eq(listings.propertyRequestId, propertyRequests.id))
    .where(and(eq(propertyRequests.hostId, actor.id), requestId ? eq(propertyRequests.id, requestId) : undefined))
    .orderBy(desc(propertyRequests.submittedAt));

  return rows.map(({ agentName, agentPhone, listing, coverPath, ...r }) => {
    // The content of a draft is the Agent's work in progress: the Host only learns that it exists.
    const shown = listing && listing.status !== "draft" ? { ...listing, coverPath } : null;
    return {
      ...r,
      agent: agentName && AGENT_VISIBLE.includes(r.status) ? { name: agentName, phone: agentPhone } : null,
      listingStatus: listing?.status ?? null,
      listing: shown,
    };
  });
}

const AGENT_VISIBLE: readonly RequestStatus[] = ["accepted", "needs_changes", "approved"];

export type HostRequest = Awaited<ReturnType<typeof listMyRequests>>[number];

/** One request with its history, or null if missing / not yours. Never returns agent_notes. */
export async function getMyRequest(actor: Actor, requestId: string) {
  assertHost(actor);
  const [request] = await db
    .select(detailColumns)
    .from(propertyRequests)
    .innerJoin(wards, eq(wards.id, propertyRequests.wardId))
    .where(and(eq(propertyRequests.id, requestId), eq(propertyRequests.hostId, actor.id)))
    .limit(1);
  if (!request) return null;
  return { ...request, history: await loadHistory(requestId) };
}

// ---------- Shared read helpers ----------

// Everything both Host and Agent may see. agent_notes is deliberately not here.
const detailColumns = {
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
  depositMonths: propertyRequests.depositMonths,
  minLeaseMonths: propertyRequests.minLeaseMonths,
  furnishing: propertyRequests.furnishing,
  availableFrom: propertyRequests.availableFrom,
  amenities: propertyRequests.amenities,
  commissionOfferPercent: propertyRequests.commissionOfferPercent,
  submittedAt: propertyRequests.submittedAt,
};

function loadHistory(requestId: string) {
  return db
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
}

export function listWards() {
  return db.select({ id: wards.id, name: wards.name }).from(wards).orderBy(asc(wards.sortOrder));
}
