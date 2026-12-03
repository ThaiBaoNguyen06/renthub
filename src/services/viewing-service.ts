import "server-only";
import { and, asc, count, desc, eq, gt, inArray, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { enquiries, listingImages, listings, propertyRequests, users, viewings, wards } from "@/db/schema";
import { VIEWING_NOTIFICATION } from "@/domain/notification";
import type { Actor } from "@/domain/property-request";
import { canTransitionViewing, isBookable, LIVE_STATUSES, needsReason, toStartsAt, type ViewingAction } from "@/domain/viewing";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { formatViewingTime } from "@/lib/format";
import { listingImageUrl } from "@/lib/image-url";
import { hit, LIMITS } from "@/lib/rate-limit";
import type { BookViewingInput } from "@/validators/viewing";
import { postMessage, sideOf, visibleTo } from "./enquiry-message-service";
import { createEnquiry, handledBy, lockClient, OPEN, type Tx } from "./enquiry-service";
import { notifyOtherSide } from "./notification-service";

// Viewings (spec §5 "Viewings"). A viewing belongs to an enquiry, so who may see it is decided
// by the same rule as the conversation: visibleTo(). Every change locks the enquiry row first
// and writes a message; the other side gets one notification, about the viewing.

const NOT_BOOKABLE = "Giờ này không đặt được. Vui lòng chọn giờ từ 8:00 đến 19:30, trước ít nhất 2 tiếng và trong 14 ngày tới";

const liveOn = (enquiryId: string) => and(
  eq(viewings.enquiryId, enquiryId), inArray(viewings.status, LIVE_STATUSES), gt(viewings.startsAt, sql`now()`),
);

// ---------- Booking (Client) ----------

/** Uses the Client's open enquiry on the listing, or creates one. The phone is only stored on a new enquiry. */
export async function bookViewing(actor: Actor, listingId: string, input: BookViewingInput) {
  if (actor.role !== "client") throw new ForbiddenError("Chỉ tài khoản người thuê mới đặt được lịch xem nhà");
  const startsAt = toStartsAt(input.date, input.time);
  if (!isBookable(startsAt, new Date())) throw new ValidationError(NOT_BOOKABLE);
  if (!(await hit(LIMITS.viewing, actor.id))) {
    throw new ValidationError("Bạn đã đặt lịch quá nhiều lần, vui lòng thử lại sau một giờ");
  }
  const text = [`Mình muốn đặt lịch xem nhà lúc ${formatViewingTime(startsAt)}.`, input.note].filter(Boolean).join("\n");

  return db.transaction(async (tx) => {
    await lockClient(tx, actor); // the same Client cannot create the enquiry twice from two tabs
    const [open] = await tx.select({ id: enquiries.id, status: enquiries.status, listingStatus: listings.status })
      .from(enquiries).innerJoin(listings, eq(listings.id, enquiries.listingId))
      .where(and(eq(enquiries.clientId, actor.id), eq(enquiries.listingId, listingId), inArray(enquiries.status, OPEN)))
      .for("update", { of: enquiries }).limit(1);

    let enquiryId: string;
    if (open) {
      if (open.listingStatus !== "published") throw new ValidationError("Tin đăng này không còn nhận lịch xem nhà");
      const [live] = await tx.select({ id: viewings.id }).from(viewings).where(liveOn(open.id)).limit(1);
      if (live) throw new ConflictError("Bạn đã có lịch xem căn này rồi");
      enquiryId = open.id;
      await postMessage(tx, actor, enquiryId, open.status, text);
    } else {
      if (!input.contactPhone) throw new ValidationError("Vui lòng nhập số điện thoại liên hệ");
      enquiryId = await createEnquiry(tx, actor, listingId, { message: text, contactPhone: input.contactPhone });
    }
    await tx.insert(viewings).values({ enquiryId, startsAt });
    await notifyOtherSide(tx, actor, enquiryId, "viewing_booked");
    return enquiryId;
  });
}

// ---------- Changes (both sides) ----------

/** The Agent of this viewing must be free at that time. The lock makes two confirmations take turns. */
async function assertAgentFree(tx: Tx, agentId: string, viewingId: string, startsAt: Date, message: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`viewing-agent:${agentId}`}, 0))`);
  const [clash] = await tx.select({ id: viewings.id }).from(viewings)
    .innerJoin(enquiries, eq(enquiries.id, viewings.enquiryId))
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
    .where(and(
      eq(propertyRequests.assignedAgentId, agentId), eq(viewings.status, "confirmed"),
      eq(viewings.startsAt, startsAt), ne(viewings.id, viewingId),
    )).limit(1);
  if (clash) throw new ConflictError(message);
}

export async function changeViewing(
  actor: Actor, viewingId: string, action: ViewingAction,
  input: { date?: string; time?: string; reason?: string } = {},
) {
  const side = sideOf(actor);
  const reason = needsReason(action, side) ? input.reason?.trim() : undefined;
  if (needsReason(action, side) && !reason) throw new ValidationError("Vui lòng nhập lý do");

  await db.transaction(async (tx) => {
    // Enquiry first, then the viewing: the same order everywhere, and closing the enquiry has to wait.
    const [enquiry] = await tx
      .select({ id: enquiries.id, status: enquiries.status, agentId: propertyRequests.assignedAgentId })
      .from(enquiries)
      .innerJoin(listings, eq(listings.id, enquiries.listingId))
      .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
      .where(and(
        eq(enquiries.id, sql`(select ${viewings.enquiryId} from ${viewings} where ${viewings.id} = ${viewingId})`),
        visibleTo(actor),
      ))
      .for("update", { of: enquiries });
    const [viewing] = enquiry
      ? await tx.select({ status: viewings.status, startsAt: viewings.startsAt }).from(viewings).where(eq(viewings.id, viewingId))
      : [];
    if (!enquiry || !viewing) throw new NotFoundError("Không tìm thấy lịch hẹn");

    const now = new Date();
    const check = canTransitionViewing(viewing, action, side, now);
    if (!check.ok) {
      throw new ConflictError(check.error === "STARTED" ? "Lịch hẹn này đã qua giờ" : "Lịch hẹn đã thay đổi, vui lòng tải lại trang");
    }

    let startsAt = viewing.startsAt;
    if (action === "propose") {
      startsAt = toStartsAt(input.date ?? "", input.time ?? "");
      if (!isBookable(startsAt, now)) throw new ValidationError(NOT_BOOKABLE);
      if (startsAt.getTime() === viewing.startsAt.getTime()) throw new ValidationError("Giờ mới phải khác giờ hiện tại");
    }
    if ((check.to === "confirmed" || check.to === "proposed") && enquiry.agentId) {
      await assertAgentFree(tx, enquiry.agentId, viewingId, startsAt, side === "agent"
        ? "Bạn đã xác nhận một lịch khác vào giờ này"
        : "Môi giới vừa có lịch khác vào giờ này, vui lòng nhắn môi giới để đổi giờ");
    }

    await tx.update(viewings).set({ status: check.to, startsAt, reason }).where(eq(viewings.id, viewingId));
    await postMessage(tx, actor, enquiry.id, enquiry.status, describe(action, startsAt, viewing.startsAt, reason));
    await notifyOtherSide(tx, actor, enquiry.id, VIEWING_NOTIFICATION[action]);
  });
}

function describe(action: ViewingAction, at: Date, before: Date, reason?: string) {
  const when = formatViewingTime(at);
  switch (action) {
    case "confirm": return `Mình xác nhận lịch xem nhà lúc ${when}.`;
    case "accept": return `Mình đồng ý xem nhà lúc ${when}.`;
    case "propose": return `Mình đề nghị đổi lịch xem nhà từ ${formatViewingTime(before)} sang ${when}.`;
    case "decline": return `Mình không nhận được lịch xem nhà lúc ${when}. Lý do: ${reason}`;
    case "cancel": return `Mình huỷ lịch xem nhà lúc ${when}.${reason ? ` Lý do: ${reason}` : ""}`;
  }
}

// ---------- Reading ----------

const coverPath = sql<string | null>`(
  select ${listingImages.storagePath} from ${listingImages}
  where ${listingImages.listingId} = ${listings.id}
  order by ${listingImages.sortOrder}, ${listingImages.createdAt} limit 1)`;

/** Same columns for both sides. The phone and name are the Client's: a Client sees their own. */
function selectViewings(actor: Actor, where: SQL | undefined) {
  return db
    .select({
      id: viewings.id, enquiryId: viewings.enquiryId, startsAt: viewings.startsAt, status: viewings.status, reason: viewings.reason,
      listingId: listings.id, listingTitle: listings.title, listingSlug: listings.slug, listingStatus: listings.status,
      wardName: wards.name, coverPath, clientName: users.name, contactPhone: enquiries.contactPhone,
    })
    .from(viewings)
    .innerJoin(enquiries, eq(enquiries.id, viewings.enquiryId))
    .innerJoin(listings, eq(listings.id, enquiries.listingId))
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .innerJoin(users, eq(users.id, enquiries.clientId))
    .where(and(visibleTo(actor), where));
}

const toView = ({ coverPath, ...v }: Awaited<ReturnType<typeof selectViewings>>[number]) =>
  ({ ...v, cover: coverPath && listingImageUrl(coverPath) });
export type ViewingRow = ReturnType<typeof toView>;

const PAST_LIMIT = 50;
const isLiveSql = and(inArray(viewings.status, LIVE_STATUSES), gt(viewings.startsAt, sql`now()`))!;

/** "Lịch hẹn" page of either side: upcoming soonest first; past, declined and cancelled latest first. */
export async function listViewings(actor: Actor) {
  const [upcoming, past] = await Promise.all([
    selectViewings(actor, isLiveSql).orderBy(asc(viewings.startsAt)),
    selectViewings(actor, sql`not (${isLiveSql})`).orderBy(desc(viewings.startsAt)).limit(PAST_LIMIT),
  ]);
  return { upcoming: upcoming.map(toView), past: past.map(toView) };
}

/** The live viewing of one conversation, if any. */
export async function getLiveViewing(actor: Actor, enquiryId: string) {
  const [row] = await selectViewings(actor, liveOn(enquiryId)).limit(1);
  return row ? toView(row) : null;
}

/** Bookings waiting for this Agent's answer (tab badge). */
export async function countPendingViewings(actor: Actor) {
  if (actor.role !== "agent") throw new ForbiddenError();
  const [row] = await db.select({ n: count() }).from(viewings)
    .innerJoin(enquiries, eq(enquiries.id, viewings.enquiryId))
    .where(and(handledBy(actor), eq(viewings.status, "pending"), gt(viewings.startsAt, sql`now()`)));
  return row.n;
}
