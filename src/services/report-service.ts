import "server-only";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { listings, reports, users } from "@/db/schema";
import type { Actor } from "@/domain/property-request";
import { REPORT_TRANSITIONS, type ReportAction, type ReportStatus } from "@/domain/report";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hit, LIMITS } from "@/lib/rate-limit";
import type { ReportInput } from "@/validators/report";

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
  if (listingId) {
    const [listing] = await db.select({ status: listings.status }).from(listings).where(eq(listings.id, listingId)).limit(1);
    if (listing?.status !== "published") throw new NotFoundError("Tin đăng này không còn hiển thị");
  }
  if (!(await hit(LIMITS.report, actor.id))) {
    throw new ValidationError("Bạn đã gửi quá nhiều báo cáo, vui lòng thử lại sau một giờ");
  }
  await db.insert(reports).values({ reporterId: actor.id, listingId, reason: input.reason, message: input.message });
}

export async function listMyReports(actor: Actor) {
  assertRole(actor, "client");
  return db
    .select({
      id: reports.id, reason: reports.reason, message: reports.message, status: reports.status,
      createdAt: reports.createdAt, listingTitle: listings.title,
    })
    .from(reports)
    .leftJoin(listings, eq(listings.id, reports.listingId))
    .where(eq(reports.reporterId, actor.id))
    .orderBy(desc(reports.createdAt));
}

// ---------- Admin ----------

/** Unresolved first, newest first. */
export async function listReports(actor: Actor, status?: ReportStatus) {
  assertRole(actor, "admin");
  return db
    .select({
      id: reports.id, reason: reports.reason, message: reports.message, status: reports.status, createdAt: reports.createdAt,
      reporterName: users.name, reporterEmail: users.email, reporterPhone: users.phone,
      listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status,
    })
    .from(reports)
    .innerJoin(users, eq(users.id, reports.reporterId))
    .leftJoin(listings, eq(listings.id, reports.listingId))
    .where(status ? eq(reports.status, status) : undefined)
    .orderBy(sql`${reports.status} = 'resolved'`, desc(reports.createdAt));
}

export async function countReports(actor: Actor) {
  assertRole(actor, "admin");
  const rows = await db.select({ status: reports.status, n: count() }).from(reports).groupBy(reports.status);
  const counts: Record<ReportStatus, number> = { new: 0, in_progress: 0, resolved: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

/** The one path for every status change: the update only matches the expected current status. */
export async function changeReportStatus(actor: Actor, reportId: string, action: ReportAction) {
  assertRole(actor, "admin");
  const { from, to } = REPORT_TRANSITIONS[action];
  const updated = await db.update(reports).set({ status: to })
    .where(and(eq(reports.id, reportId), eq(reports.status, from))).returning({ id: reports.id });
  if (updated.length === 0) throw new ConflictError("Báo cáo đã thay đổi, vui lòng tải lại trang");
}
