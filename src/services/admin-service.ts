import "server-only";
import bcrypt from "bcryptjs";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import { issueResetToken } from "@/db/password-reset";
import { adminActions, enquiries, listings, propertyRequests, users, viewings } from "@/db/schema";
import { foldAccents, OPEN_WORK_STATUSES } from "@/domain/admin";
import type { CurrentUser, Role } from "@/lib/auth";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import type { CreateAgentInput } from "@/validators/auth";
import { clearWorkNotifications, notify } from "./notification-service";

// Admin area (spec §9): accounts, handover and history. Reports are in report-service.ts.
// Admins see how much work an Agent has, never the homes themselves.

export const ADMIN_PAGE_SIZE = 30;

export function assertAdmin(actor: CurrentUser) {
  if (actor.role !== "admin") throw new ForbiddenError();
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Always inside the transaction of the change it describes. */
export async function logAdminAction(tx: Tx, actor: CurrentUser, entry: Omit<typeof adminActions.$inferInsert, "id" | "actorId" | "createdAt">) {
  await tx.insert(adminActions).values({ ...entry, actorId: actor.id });
}

// ---------- Overview ----------

export async function getOverview(actor: CurrentUser) {
  assertAdmin(actor);
  const rows = await db
    .select({
      role: users.role,
      active: sql<number>`count(*) filter (where ${users.isActive})`.mapWith(Number),
      recent: sql<number>`count(*) filter (where ${users.createdAt} > now() - interval '7 days')`.mapWith(Number),
    })
    .from(users).groupBy(users.role);
  const of = (role: Role) => rows.find((r) => r.role === role) ?? { active: 0, recent: 0 };
  return { agent: of("agent"), client: of("client"), host: of("host") };
}

// ---------- Accounts ----------

/** "Nguyễn Đức" is found by "nguyen duc": same folding as foldAccents(), done in SQL. */
const foldedName = sql`replace(regexp_replace(normalize(lower(${users.name}), NFD), ${"[̀-ͯ]"}, '', 'g'), 'đ', 'd')`;
const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

export type AccountFilter = { roles: Role[]; q?: string; active?: boolean; page: number };

/** One row more than a page, so the caller knows whether there is a next one. */
export function listAccounts(actor: CurrentUser, { roles, q, active, page }: AccountFilter) {
  assertAdmin(actor);
  const conditions: (SQL | undefined)[] = [inArray(users.role, roles)];
  if (active !== undefined) conditions.push(eq(users.isActive, active));
  if (q) {
    const digits = q.replace(/[\s.-]/g, "");
    conditions.push(or(
      sql`${foldedName} like ${`%${escapeLike(foldAccents(q))}%`}`,
      ilike(users.email, `%${escapeLike(q)}%`),
      /^\d{3,}$/.test(digits) ? ilike(users.phone, `%${digits}%`) : undefined,
    ));
  }
  return db
    .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, role: users.role, isActive: users.isActive, createdAt: users.createdAt })
    .from(users)
    .where(and(...conditions))
    .orderBy(desc(users.createdAt), asc(users.id))
    .limit(ADMIN_PAGE_SIZE + 1)
    .offset((page - 1) * ADMIN_PAGE_SIZE);
}

/** Null when missing or when the account is not one of these roles. */
export async function getAccount(actor: CurrentUser, userId: string, roles: readonly Role[]) {
  assertAdmin(actor);
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, role: users.role, isActive: users.isActive, createdAt: users.createdAt })
    .from(users).where(and(eq(users.id, userId), inArray(users.role, [...roles]))).limit(1);
  return user ?? null;
}

const openWorkOf = (agentId: string) =>
  and(eq(propertyRequests.assignedAgentId, agentId), inArray(propertyRequests.status, [...OPEN_WORK_STATUSES]));

/** Counts only (spec §9). */
export async function getAgentWork(actor: CurrentUser, agentId: string) {
  assertAdmin(actor);
  const [[work], [published], [unanswered], [upcoming]] = await Promise.all([
    db.select({ n: count() }).from(propertyRequests).where(openWorkOf(agentId)),
    db.select({ n: count() }).from(listings).innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(and(eq(propertyRequests.assignedAgentId, agentId), eq(listings.status, "published"))),
    db.select({ n: count() }).from(enquiries)
      .innerJoin(listings, eq(listings.id, enquiries.listingId))
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(and(eq(propertyRequests.assignedAgentId, agentId), eq(enquiries.status, "new"))),
    db.select({ n: count() }).from(viewings)
      .innerJoin(enquiries, eq(enquiries.id, viewings.enquiryId))
      .innerJoin(listings, eq(listings.id, enquiries.listingId))
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(and(
        eq(propertyRequests.assignedAgentId, agentId), gt(viewings.startsAt, sql`now()`),
        inArray(viewings.status, ["pending", "proposed", "confirmed"]),
      )),
  ]);
  return { homes: work.n, published: published.n, unanswered: unanswered.n, viewings: upcoming.n };
}

export function listActiveAgents(actor: CurrentUser) {
  assertAdmin(actor);
  return db.select({ id: users.id, name: users.name, email: users.email }).from(users)
    .where(and(eq(users.role, "agent"), eq(users.isActive, true))).orderBy(asc(users.name));
}

/** The role is set here, never taken from the form. */
export async function createAgent(actor: CurrentUser, input: CreateAgentInput) {
  assertAdmin(actor);
  const passwordHash = await bcrypt.hash(input.password, 12);
  return db.transaction(async (tx) => {
    const [created] = await tx.insert(users)
      .values({ name: input.name, email: input.email, phone: input.phone || null, passwordHash, role: "agent" })
      .onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!created) return { ok: false as const, error: "EMAIL_TAKEN" as const };
    await logAdminAction(tx, actor, { action: "create_agent", userId: created.id });
    return { ok: true as const, userId: created.id };
  });
}

export async function updateAgentContact(actor: CurrentUser, agentId: string, input: { name: string; phone: string }) {
  assertAdmin(actor);
  await db.transaction(async (tx) => {
    const updated = await tx.update(users).set({ name: input.name, phone: input.phone || null })
      .where(and(eq(users.id, agentId), eq(users.role, "agent"))).returning({ id: users.id });
    if (updated.length === 0) throw new NotFoundError("Không tìm thấy môi giới");
    await logAdminAction(tx, actor, { action: "edit_agent", userId: agentId });
  });
}

/** Returns the token for the link (spec §8). Not for admins or locked accounts. */
export async function createResetLink(actor: CurrentUser, userId: string) {
  assertAdmin(actor);
  return db.transaction(async (tx) => {
    const [user] = await tx.select({ role: users.role, isActive: users.isActive }).from(users).where(eq(users.id, userId)).for("update");
    if (!user || user.role === "admin") throw new NotFoundError("Không tìm thấy tài khoản");
    if (!user.isActive) throw new ValidationError("Tài khoản này đang bị khóa");
    await logAdminAction(tx, actor, { action: "reset_link", userId });
    return issueResetToken(tx, userId, actor.id);
  });
}

// ---------- Lock / unlock ----------

async function lockRow(tx: Tx, userId: string) {
  const [user] = await tx.select({ role: users.role, isActive: users.isActive }).from(users).where(eq(users.id, userId)).for("update");
  if (!user || user.role === "admin") throw new NotFoundError("Không tìm thấy tài khoản");
  return user;
}

/** Raising session_version keeps old logins dead even after an unlock. */
export async function lockAccount(actor: CurrentUser, userId: string, reason: string, force: boolean) {
  assertAdmin(actor);
  await db.transaction(async (tx) => {
    const user = await lockRow(tx, userId);
    if (!user.isActive) throw new ConflictError("Tài khoản này đã bị khóa");
    if (user.role === "agent" && !force) {
      const [work] = await tx.select({ n: count() }).from(propertyRequests).where(openWorkOf(userId));
      if (work.n > 0) {
        throw new ValidationError(`Môi giới còn phụ trách ${work.n} căn. Hãy bàn giao trước, hoặc chọn khóa ngay nếu khẩn cấp.`);
      }
    }
    await tx.update(users).set({ isActive: false, sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, userId));
    await logAdminAction(tx, actor, { action: "lock", userId, reason });
  });
}

export async function unlockAccount(actor: CurrentUser, userId: string, reason: string) {
  assertAdmin(actor);
  await db.transaction(async (tx) => {
    const user = await lockRow(tx, userId);
    if (user.isActive) throw new ConflictError("Tài khoản này đang hoạt động");
    await tx.update(users).set({ isActive: true }).where(eq(users.id, userId));
    await logAdminAction(tx, actor, { action: "unlock", userId, reason });
  });
}

// ---------- Handover ----------

/**
 * Moves all open work to another active Agent. Listings, conversations and viewings follow,
 * because they find their Agent through the request.
 */
export async function handOverWork(actor: CurrentUser, fromId: string, toId: string, reason: string) {
  assertAdmin(actor);
  if (fromId === toId) throw new ValidationError("Hãy chọn một môi giới khác");
  return db.transaction(async (tx) => {
    // Both rows in id order: two handovers in opposite directions cannot deadlock.
    const agents = await tx.select({ id: users.id, isActive: users.isActive }).from(users)
      .where(and(inArray(users.id, [fromId, toId]), eq(users.role, "agent"))).orderBy(asc(users.id)).for("update");
    if (!agents.some((a) => a.id === fromId)) throw new NotFoundError("Không tìm thấy môi giới");
    if (!agents.some((a) => a.id === toId && a.isActive)) throw new ValidationError("Môi giới nhận việc không còn hoạt động");

    // Before the move, while the two Agents' viewings can still be told apart.
    const agentOf = alias(propertyRequests, "other_request");
    const otherViewing = alias(viewings, "other_viewing");
    const otherEnquiry = alias(enquiries, "other_enquiry");
    const otherListing = alias(listings, "other_listing");
    const [clashes] = await tx.select({ n: count() }).from(viewings)
      .innerJoin(enquiries, eq(enquiries.id, viewings.enquiryId))
      .innerJoin(listings, eq(listings.id, enquiries.listingId))
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(and(
        eq(propertyRequests.assignedAgentId, fromId), eq(viewings.status, "confirmed"), gt(viewings.startsAt, sql`now()`),
        inArray(viewings.startsAt, tx.select({ at: otherViewing.startsAt }).from(otherViewing)
          .innerJoin(otherEnquiry, eq(otherEnquiry.id, otherViewing.enquiryId))
          .innerJoin(otherListing, eq(otherListing.id, otherEnquiry.listingId))
          .innerJoin(agentOf, eq(agentOf.id, otherListing.propertyRequestId))
          .where(and(eq(agentOf.assignedAgentId, toId), eq(otherViewing.status, "confirmed")))),
      ));

    // A commission already received stays with the Agent who received it (spec §3).
    await tx.update(propertyRequests).set({ commissionAgentId: fromId })
      .where(and(openWorkOf(fromId), isNotNull(propertyRequests.commissionReceivedAt), isNull(propertyRequests.commissionAgentId)));
    const moved = await tx.update(propertyRequests).set({ assignedAgentId: toId }).where(openWorkOf(fromId)).returning({ id: propertyRequests.id });
    if (moved.length === 0) throw new ConflictError("Môi giới này không còn việc để bàn giao");

    await logAdminAction(tx, actor, { action: "handover", userId: fromId, toUserId: toId, itemCount: moved.length, reason });
    await clearWorkNotifications(tx, fromId);
    await notify(tx, [toId], "handover", fromId, `${moved.length} căn`);
    return { moved: moved.length, clashes: clashes.n };
  });
}

// ---------- History ----------

const actorUser = alias(users, "actor_user");
const subject = alias(users, "subject_user");
const receiver = alias(users, "to_user");

/** Newest first; one row more than a page. With `userId`: only what concerns that account. */
export function listAdminActions(actor: CurrentUser, { userId, page = 1 }: { userId?: string; page?: number }) {
  assertAdmin(actor);
  return db
    .select({
      id: adminActions.id, action: adminActions.action, reason: adminActions.reason, createdAt: adminActions.createdAt,
      itemCount: adminActions.itemCount, actorName: actorUser.name,
      userId: subject.id, userName: subject.name, userRole: subject.role,
      toId: receiver.id, toName: receiver.name, listingTitle: listings.title,
    })
    .from(adminActions)
    .innerJoin(actorUser, eq(actorUser.id, adminActions.actorId))
    .innerJoin(subject, eq(subject.id, adminActions.userId))
    .leftJoin(receiver, eq(receiver.id, adminActions.toUserId))
    .leftJoin(listings, eq(listings.id, adminActions.listingId))
    .where(userId ? or(eq(adminActions.userId, userId), eq(adminActions.toUserId, userId)) : undefined)
    .orderBy(desc(adminActions.createdAt), asc(adminActions.id))
    .limit(ADMIN_PAGE_SIZE + 1)
    .offset((page - 1) * ADMIN_PAGE_SIZE);
}
