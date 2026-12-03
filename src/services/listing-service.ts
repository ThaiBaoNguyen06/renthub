import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { listingImages, listings, propertyRequests, wards } from "@/db/schema";
import {
  canEditListing, canEditPhotos, canTransitionListing, EDITABLE_LISTING_STATUSES, missingForPublish, type ListingAction,
} from "@/domain/listing";
import type { Actor } from "@/domain/property-request";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { listingImageUrl } from "@/lib/image-url";
import { hit, LIMITS } from "@/lib/rate-limit";
import { listingSlug } from "@/lib/slug";
import { createSignedUpload, fileExists, IMAGE_TYPES, MAX_IMAGES_PER_LISTING, removeFiles } from "@/lib/storage";
import type { ListingInput } from "@/validators/listing";
import { notify } from "./notification-service";

// The managing Agent of a listing is the Agent assigned to its Property Request.
// Every query below filters on that, so another Agent's listing is simply "not found".

function assertAgent(actor: Actor) {
  if (actor.role !== "agent") throw new ForbiddenError();
}

const notFound = () => new NotFoundError("Không tìm thấy tin đăng");

/** SQL condition: the listing belongs to a request assigned to this Agent. */
function managedBy(actor: Actor) {
  return inArray(
    listings.propertyRequestId,
    db.select({ id: propertyRequests.id }).from(propertyRequests).where(eq(propertyRequests.assignedAgentId, actor.id)),
  );
}

async function loadManaged(actor: Actor, listingId: string) {
  assertAgent(actor);
  const [row] = await db
    .select({ id: listings.id, status: listings.status, title: listings.title, monthlyPrice: listings.monthlyPrice, wardId: listings.wardId })
    .from(listings)
    .where(and(eq(listings.id, listingId), managedBy(actor)))
    .limit(1);
  if (!row) throw notFound();
  return row;
}

async function loadPhotoEditable(actor: Actor, listingId: string) {
  const row = await loadManaged(actor, listingId);
  if (!canEditPhotos(row.status)) {
    throw new ConflictError("Chỉ đổi ảnh được khi tin ở trạng thái nháp. Hãy gỡ tin và mở lại để đổi ảnh.");
  }
}

/**
 * The one path for content edits. The WHERE repeats the status rule, so archiving in between
 * makes this a no-op. Returns whether the change is already public (the caller refreshes the cache).
 */
async function saveContent(actor: Actor, listingId: string, values: Partial<ListingInput> & { slug?: string }) {
  const row = await loadManaged(actor, listingId);
  if (!canEditListing(row.status)) throw new ConflictError("Tin đã gỡ. Hãy mở lại thành nháp để sửa.");

  const [updated] = await db
    .update(listings)
    .set(values)
    .where(and(eq(listings.id, listingId), inArray(listings.status, [...EDITABLE_LISTING_STATUSES]), managedBy(actor)))
    .returning({ status: listings.status });
  if (!updated) throw new ConflictError("Tin đăng đã thay đổi, vui lòng tải lại trang");
  return { isPublic: updated.status === "published" };
}

function isUniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

// ---------- Create / edit ----------

/**
 * Draft listing from an approved request. Copies the public content only:
 * address_line, the notes and the commission stay on the request.
 */
export async function createListingFromRequest(actor: Actor, requestId: string) {
  assertAgent(actor);
  const [request] = await db
    .select({
      status: propertyRequests.status,
      propertyType: propertyRequests.propertyType,
      title: propertyRequests.title,
      description: propertyRequests.description,
      monthlyPrice: propertyRequests.monthlyPrice,
      areaSqm: propertyRequests.areaSqm,
      bedrooms: propertyRequests.bedrooms,
      bathrooms: propertyRequests.bathrooms,
      wardId: propertyRequests.wardId,
      depositMonths: propertyRequests.depositMonths,
      minLeaseMonths: propertyRequests.minLeaseMonths,
      furnishing: propertyRequests.furnishing,
      availableFrom: propertyRequests.availableFrom,
      amenities: propertyRequests.amenities,
    })
    .from(propertyRequests)
    .where(and(eq(propertyRequests.id, requestId), eq(propertyRequests.assignedAgentId, actor.id)))
    .limit(1);
  if (!request) throw new NotFoundError("Không tìm thấy hồ sơ");

  const { status, ...content } = request;
  if (status !== "approved") throw new ConflictError("Chỉ tạo tin đăng từ hồ sơ đã duyệt");
  const id = randomUUID(); // known before insert, so the slug can carry its suffix
  try {
    await db.insert(listings).values({
      ...content,
      id,
      propertyRequestId: requestId,
      slug: listingSlug(content.title, id),
      status: "draft",
    });
  } catch (e) {
    // property_request_id is unique: a second click or a second tab lands here.
    if (isUniqueViolation(e)) throw new ConflictError("Hồ sơ này đã có tin đăng");
    throw e;
  }
  return id;
}

export async function updateListing(actor: Actor, listingId: string, input: ListingInput) {
  const [ward] = await db.select({ id: wards.id }).from(wards).where(eq(wards.id, input.wardId)).limit(1);
  if (!ward) throw new ValidationError("Phường không hợp lệ");

  return saveContent(actor, listingId, { ...input, slug: listingSlug(input.title, listingId) });
}

/** Price only, for the price page. */
export function updateListingPrice(actor: Actor, listingId: string, monthlyPrice: number) {
  return saveContent(actor, listingId, { monthlyPrice });
}

// ---------- Status (one path for every transition) ----------

export async function changeListingStatus(actor: Actor, listingId: string, action: ListingAction) {
  const row = await loadManaged(actor, listingId);
  const [{ imageCount }] = await db
    .select({ imageCount: count() })
    .from(listingImages)
    .where(eq(listingImages.listingId, listingId));

  const check = canTransitionListing(row.status, action, { ...row, imageCount });
  if (!check.ok) {
    if (check.error === "INCOMPLETE") throw new ValidationError(`Chưa thể đăng tin. Còn thiếu: ${check.missing.join(", ")}`);
    throw new ConflictError("Không thể thực hiện thao tác này ở trạng thái hiện tại");
  }

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(listings)
      .set({ status: check.to, ...(action === "publish" && { publishedAt: sql`now()` }) })
      .where(and(eq(listings.id, listingId), eq(listings.status, row.status), managedBy(actor)))
      .returning({ slug: listings.slug, title: listings.title, requestId: listings.propertyRequestId });
    if (!updated) throw new ConflictError("Tin đăng đã thay đổi, vui lòng tải lại trang");
    if (action === "publish") {
      const [request] = await tx.select({ hostId: propertyRequests.hostId }).from(propertyRequests)
        .where(eq(propertyRequests.id, updated.requestId));
      await notify(tx, [request.hostId], "listing_published", updated.requestId, updated.title);
    }
    return updated.slug;
  });
}

// ---------- Photos (docs/architecture.md §7) ----------

/** Step 1: a signed URL for one file. The path is chosen here, never by the browser. */
export async function requestImageUpload(actor: Actor, listingId: string, contentType: keyof typeof IMAGE_TYPES) {
  await loadPhotoEditable(actor, listingId);
  const [{ n }] = await db.select({ n: count() }).from(listingImages).where(eq(listingImages.listingId, listingId));
  if (n >= MAX_IMAGES_PER_LISTING) throw new ValidationError(`Tối đa ${MAX_IMAGES_PER_LISTING} ảnh cho một tin`);
  if (!(await hit(LIMITS.imageUpload, actor.id))) {
    throw new ValidationError("Bạn đã tải quá nhiều ảnh, vui lòng thử lại sau một giờ");
  }

  const path = `${listingId}/${randomUUID()}.${IMAGE_TYPES[contentType]}`;
  return createSignedUpload(path);
}

const PATH_PATTERN = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** Step 3: the browser says the PUT succeeded; we check the file really is there, then record it. */
export async function confirmImage(actor: Actor, listingId: string, path: string) {
  await loadPhotoEditable(actor, listingId);
  if (!PATH_PATTERN.test(path) || !path.startsWith(`${listingId}/`)) throw new ValidationError("Đường dẫn ảnh không hợp lệ");
  if (!(await fileExists(path))) throw new ValidationError("Không tìm thấy ảnh vừa tải lên, vui lòng thử lại");

  return db.transaction(async (tx) => {
    const [dup] = await tx.select({ id: listingImages.id }).from(listingImages)
      .where(and(eq(listingImages.listingId, listingId), eq(listingImages.storagePath, path))).limit(1);
    if (dup) return dup.id;

    const [{ last }] = await tx.select({ last: max(listingImages.sortOrder) }).from(listingImages)
      .where(eq(listingImages.listingId, listingId));
    const [created] = await tx.insert(listingImages)
      .values({ listingId, storagePath: path, sortOrder: (last ?? -1) + 1 })
      .returning({ id: listingImages.id });
    return created.id;
  });
}

export async function deleteImage(actor: Actor, listingId: string, imageId: string) {
  await loadPhotoEditable(actor, listingId);
  const deleted = await db
    .delete(listingImages)
    .where(and(eq(listingImages.id, imageId), eq(listingImages.listingId, listingId)))
    .returning({ storagePath: listingImages.storagePath });
  if (deleted.length === 0) throw new NotFoundError("Không tìm thấy ảnh");
  await removeFiles(deleted.map((d) => d.storagePath)); // DB row first: a leftover file is harmless
}

/** New order = the full list of this listing's photo ids; the first one is the cover. */
export async function reorderImages(actor: Actor, listingId: string, imageIds: string[]) {
  await loadPhotoEditable(actor, listingId);
  await db.transaction(async (tx) => {
    const current = await tx.select({ id: listingImages.id }).from(listingImages)
      .where(eq(listingImages.listingId, listingId));
    const same = current.length === imageIds.length
      && new Set(imageIds).size === imageIds.length
      && current.every((c) => imageIds.includes(c.id));
    if (!same) throw new ConflictError("Danh sách ảnh đã thay đổi, vui lòng tải lại trang");

    for (const [i, id] of imageIds.entries()) {
      await tx.update(listingImages).set({ sortOrder: i }).where(eq(listingImages.id, id));
    }
  });
}

// ---------- Reads for the Agent ----------

export function listMyListings(actor: Actor) {
  assertAgent(actor);
  const cover = sql<string | null>`(
    select ${listingImages.storagePath} from ${listingImages}
    where ${listingImages.listingId} = ${listings.id}
    order by ${listingImages.sortOrder} limit 1)`;
  return db
    .select({
      id: listings.id,
      title: listings.title,
      slug: listings.slug,
      status: listings.status,
      propertyRequestId: listings.propertyRequestId,
      propertyType: listings.propertyType,
      monthlyPrice: listings.monthlyPrice,
      areaSqm: listings.areaSqm,
      bedrooms: listings.bedrooms,
      wardName: wards.name,
      updatedAt: listings.updatedAt,
      coverPath: cover,
    })
    .from(listings)
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .where(managedBy(actor))
    .orderBy(desc(listings.updatedAt));
}

export async function getListingForAgent(actor: Actor, listingId: string) {
  assertAgent(actor);
  const [listing] = await db
    .select({
      id: listings.id,
      propertyRequestId: listings.propertyRequestId,
      slug: listings.slug,
      status: listings.status,
      propertyType: listings.propertyType,
      title: listings.title,
      description: listings.description,
      monthlyPrice: listings.monthlyPrice,
      areaSqm: listings.areaSqm,
      bedrooms: listings.bedrooms,
      bathrooms: listings.bathrooms,
      wardId: listings.wardId,
      wardName: wards.name,
      street: listings.street,
      depositMonths: listings.depositMonths,
      minLeaseMonths: listings.minLeaseMonths,
      furnishing: listings.furnishing,
      availableFrom: listings.availableFrom,
      electricityPrice: listings.electricityPrice,
      waterPrice: listings.waterPrice,
      waterUnit: listings.waterUnit,
      managementFee: listings.managementFee,
      amenities: listings.amenities,
      publishedAt: listings.publishedAt,
      updatedAt: listings.updatedAt,
    })
    .from(listings)
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .where(and(eq(listings.id, listingId), managedBy(actor)))
    .limit(1);
  if (!listing) return null;

  const images = (await db
    .select({ id: listingImages.id, storagePath: listingImages.storagePath })
    .from(listingImages)
    .where(eq(listingImages.listingId, listingId))
    .orderBy(asc(listingImages.sortOrder), asc(listingImages.createdAt)))
    .map((img) => ({ id: img.id, path: img.storagePath, url: listingImageUrl(img.storagePath) }));

  return {
    ...listing,
    images,
    missing: missingForPublish({ ...listing, imageCount: images.length }),
  };
}

/** For the request page: does this approved request already have a listing? */
export async function findListingIdForRequest(actor: Actor, requestId: string) {
  assertAgent(actor);
  const [row] = await db
    .select({ id: listings.id })
    .from(listings)
    .where(and(eq(listings.propertyRequestId, requestId), managedBy(actor)))
    .limit(1);
  return row?.id ?? null;
}
