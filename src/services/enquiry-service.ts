import "server-only";
import { and, count, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { enquiries, listings, propertyRequests, users, wards } from "@/db/schema";
import { canSendEnquiry, canTransitionEnquiry, type EnquiryAction, type EnquiryStatus } from "@/domain/enquiry";
import type { Actor } from "@/domain/property-request";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import type { EnquiryInput } from "@/validators/enquiry";

// Enquiries (spec §5). client_id comes from the session; status from the transition table.
// The Agent who handles an enquiry is the Agent assigned to the listing's Property Request
// (docs/database.md), so every Agent query joins through that.

const OPEN: EnquiryStatus[] = ["new", "contacted"];

function assertClient(actor: Actor) {
  if (actor.role !== "client") throw new ForbiddenError("Chỉ tài khoản người thuê mới gửi được yêu cầu liên hệ");
}

function assertAgent(actor: Actor) {
  if (actor.role !== "agent") throw new ForbiddenError();
}

// ---------- Client ----------

const GATE_MESSAGE = {
  LISTING_NOT_PUBLISHED: "Tin đăng này không còn nhận liên hệ",
  ALREADY_OPEN: "Bạn đã gửi yêu cầu cho tin này, môi giới sẽ liên hệ lại sớm",
  RATE_LIMITED: "Bạn đã gửi quá nhiều yêu cầu, vui lòng thử lại sau một giờ",
} as const;

export async function sendEnquiry(actor: Actor, listingId: string, input: EnquiryInput) {
  assertClient(actor);

  return db.transaction(async (tx) => {
    // One Client's submissions run one at a time (double click, two tabs), so the
    // "already open" and rate-limit checks below always see the previous insert.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`enquiry:${actor.id}`}, 0))`);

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
  });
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

/** Only the Client's own enquiries. No Agent notes exist, and nothing internal is selected. */
export async function listMyEnquiries(actor: Actor) {
  assertClient(actor);
  return db
    .select({
      id: enquiries.id, status: enquiries.status, message: enquiries.message, contactPhone: enquiries.contactPhone,
      createdAt: enquiries.createdAt, updatedAt: enquiries.updatedAt,
      listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status, wardName: wards.name,
    })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .where(eq(enquiries.clientId, actor.id))
    .orderBy(desc(enquiries.createdAt));
}

// ---------- Agent ----------

/** SQL condition: the enquiry is on a listing whose request is assigned to this Agent. */
function handledBy(actor: Actor) {
  return inArray(
    enquiries.listingId,
    db.select({ id: listings.id }).from(listings)
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(eq(propertyRequests.assignedAgentId, actor.id)),
  );
}

/** Inbox: enquiries on this Agent's listings, open ones first, newest first. */
export async function listAgentEnquiries(actor: Actor, status?: EnquiryStatus) {
  assertAgent(actor);
  return db
    .select({
      id: enquiries.id, status: enquiries.status, message: enquiries.message, contactPhone: enquiries.contactPhone,
      createdAt: enquiries.createdAt, updatedAt: enquiries.updatedAt,
      clientName: users.name, clientEmail: users.email,
      listingId: listings.id, listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status,
    })
    .from(enquiries)
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(users, eq(users.id, enquiries.clientId))
    .where(and(handledBy(actor), status ? eq(enquiries.status, status) : undefined))
    .orderBy(sql`${enquiries.status} = 'closed'`, desc(enquiries.createdAt));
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

/** The one path for every enquiry status change: transition table + conditional update. */
export async function changeEnquiryStatus(actor: Actor, enquiryId: string, action: EnquiryAction) {
  assertAgent(actor);
  const [row] = await db.select({ status: enquiries.status }).from(enquiries)
    .where(and(eq(enquiries.id, enquiryId), handledBy(actor))).limit(1);
  if (!row) throw new NotFoundError("Không tìm thấy yêu cầu liên hệ");

  const check = canTransitionEnquiry(row.status, action);
  if (!check.ok) throw new ConflictError("Không thể chuyển yêu cầu sang trạng thái này");

  const updated = await db.update(enquiries)
    .set({ status: check.to })
    .where(and(eq(enquiries.id, enquiryId), eq(enquiries.status, row.status), handledBy(actor)))
    .returning({ id: enquiries.id });
  if (updated.length === 0) throw new ConflictError("Yêu cầu đã thay đổi, vui lòng tải lại trang");
}
