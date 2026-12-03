import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import { listings, propertyRequests, reports, users } from "@/db/schema";
import { LISTING_TRANSITIONS } from "@/domain/listing";
import type { Actor } from "@/domain/property-request";
import { REPORT_OVERDUE_DAYS, REPORT_TRANSITIONS, type ReportAction, type ReportReason, type ReportStatus } from "@/domain/report";
import type { CurrentUser } from "@/lib/auth";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hit, LIMITS } from "@/lib/rate-limit";
import type { ReportInput } from "@/validators/report";
import { logAdminAction } from "./admin-service";
import { notify, notifyRole } from "./notification-service";

// Reports (spec §7). Readable by the Client who sent them and by admins, nobody else:
// a report may be about the Agent of the listing.

function assertRole(actor: Actor, role: "client" | "admin") {
  if (actor.role !== role) throw new ForbiddenError();
}

// ---------- Client ----------

/** The published listing a report is about (from ?tin=<slug>); null when it is not public. */
export async function getReportableListing(slug: string) {
  const [row] = await db.select({ id: listings.id, title: listings.title, slug: listings.slug }).from(listings)
    .where(and(eq(listings.slug, slug), eq(listings.status, "published"))).limit(1);
  return row ?? null;
}

export async function createReport(actor: Actor, listingId: string | null, input: ReportInput) {
  assertRole(actor, "client");
  let title: string | null = null;
  let agentId: string | null = null; // recorded now: a later handover must not point the report at someone else
  if (listingId) {
    const [listing] = await db.select({ status: listings.status, title: listings.title, agentId: propertyRequests.assignedAgentId }).from(listings)
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId)).where(eq(listings.id, listingId)).limit(1);
    if (listing?.status !== "published") throw new NotFoundError("Tin đăng này không còn hiển thị");
    agentId = listing.agentId;
    title = listing.title;
  }
  if (!(await hit(LIMITS.report, actor.id))) {
    throw new ValidationError("Bạn đã gửi quá nhiều báo cáo, vui lòng thử lại sau một giờ");
  }
  await db.transaction(async (tx) => {
    const [created] = await tx.insert(reports)
      .values({ reporterId: actor.id, listingId, agentId, reason: input.reason, message: input.message }).returning({ id: reports.id });
    await notifyRole(tx, "admin", "report_new", created.id, title);
  });
}

export async function listMyReports(actor: Actor) {
  assertRole(actor, "client");
  return db
    .select({
      id: reports.id, reason: reports.reason, message: reports.message, status: reports.status,
      createdAt: reports.createdAt, outcome: reports.outcome, listingTitle: listings.title,
    })
    .from(reports)
    .leftJoin(listings, eq(listings.id, reports.listingId))
    .where(eq(reports.reporterId, actor.id))
    .orderBy(desc(reports.createdAt));
}

// ---------- Admin ----------

const reporter = alias(users, "reporter");
const agent = alias(users, "agent");
const columns = {
  id: reports.id, reason: reports.reason, message: reports.message, status: reports.status, createdAt: reports.createdAt,
  updatedAt: reports.updatedAt, adminNote: reports.adminNote, outcome: reports.outcome,
  overdue: sql<boolean>`${reports.status} <> 'resolved' and ${reports.createdAt} < now() - make_interval(days => ${REPORT_OVERDUE_DAYS})`,
  reporterId: reports.reporterId, reporterName: reporter.name, reporterEmail: reporter.email, reporterPhone: reporter.phone,
  listingId: listings.id, listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status,
  agentId: agent.id, agentName: agent.name, agentIsActive: agent.isActive,
};

const adminReports = () => db.select(columns).from(reports)
  .innerJoin(reporter, eq(reporter.id, reports.reporterId))
  .leftJoin(listings, eq(listings.id, reports.listingId))
  .leftJoin(agent, eq(agent.id, reports.agentId));

export type ReportFilter = { status?: ReportStatus; reason?: ReportReason; reporterId?: string; agentId?: string };

/** Open reports first, the longest waiting on top; then the resolved ones, latest first. */
export async function listReports(actor: Actor, f: ReportFilter = {}) {
  assertRole(actor, "admin");
  return adminReports()
    .where(and(
      f.status && eq(reports.status, f.status),
      f.reason && eq(reports.reason, f.reason),
      f.reporterId ? eq(reports.reporterId, f.reporterId) : undefined,
      f.agentId ? eq(reports.agentId, f.agentId) : undefined,
    ))
    .orderBy(
      sql`${reports.status} = 'resolved'`,
      sql`case when ${reports.status} <> 'resolved' then ${reports.createdAt} end`,
      desc(reports.createdAt),
    );
}

export async function getReport(actor: Actor, reportId: string) {
  assertRole(actor, "admin");
  const [row] = await adminReports().where(eq(reports.id, reportId)).limit(1);
  return row ?? null;
}

export async function countReports(actor: Actor) {
  assertRole(actor, "admin");
  const rows = await db.select({
    status: reports.status, n: count(),
    overdue: sql<number>`count(*) filter (where ${columns.overdue})`.mapWith(Number),
  }).from(reports).groupBy(reports.status);
  const counts = { new: 0, in_progress: 0, resolved: 0, overdue: 0 };
  for (const r of rows) {
    counts[r.status] = r.n;
    counts.overdue += r.overdue;
  }
  return counts;
}

/**
 * The one path for every status change: the update only matches the expected current status.
 * Resolving carries the outcome the reporter will read.
 */
async function changeReportStatus(actor: Actor, reportId: string, action: ReportAction, outcome?: string) {
  assertRole(actor, "admin");
  const { from, to } = REPORT_TRANSITIONS[action];
  await db.transaction(async (tx) => {
    const [updated] = await tx.update(reports).set({ status: to, outcome })
      .where(and(eq(reports.id, reportId), eq(reports.status, from))).returning({ reporterId: reports.reporterId });
    if (!updated) throw new ConflictError("Báo cáo đã thay đổi, vui lòng tải lại trang");
    if (to === "resolved") await notify(tx, [updated.reporterId], "report_resolved", reportId, null);
  });
}

export const startReport = (actor: Actor, reportId: string) => changeReportStatus(actor, reportId, "start");
export const resolveReport = (actor: Actor, reportId: string, outcome: string) => changeReportStatus(actor, reportId, "resolve", outcome);

export async function saveReportNote(actor: Actor, reportId: string, note: string) {
  assertRole(actor, "admin");
  const updated = await db.update(reports).set({ adminNote: note || null }).where(eq(reports.id, reportId)).returning({ id: reports.id });
  if (updated.length === 0) throw new NotFoundError("Không tìm thấy báo cáo");
}

/** Archives the reported listing (spec §9): the only way an admin touches a home. Returns its id for the cache. */
export async function takeDownReportedListing(actor: CurrentUser, reportId: string, reason: string) {
  assertRole(actor, "admin");
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ listingId: listings.id, agentId: propertyRequests.assignedAgentId }).from(reports)
      .innerJoin(listings, eq(listings.id, reports.listingId))
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(eq(reports.id, reportId)).limit(1);
    if (!row?.agentId) throw new NotFoundError("Báo cáo này không gắn với tin nào");
    const { from, to } = LISTING_TRANSITIONS.archive;
    const updated = await tx.update(listings).set({ status: to })
      .where(and(eq(listings.id, row.listingId), eq(listings.status, from))).returning({ id: listings.id });
    if (updated.length === 0) throw new ConflictError("Tin này không còn đăng, vui lòng tải lại trang");
    await logAdminAction(tx, actor, { action: "take_down", userId: row.agentId, listingId: row.listingId, reason });
    return row.listingId;
  });
}
