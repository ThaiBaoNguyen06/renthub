// Read-only queries for public pages (architecture §4 rule 5: no service needed, no auth involved).
//
// Privacy: these read ONLY the `listings` table (+ wards, images). The request's private
// address, host notes and agent notes are never touched here. The one exception is
// getListingAgent, which follows the request to the managing Agent and returns only their name and picture.
//
// Caching: every function is "use cache" with tags. Agent actions call updateTag() on
// publish / archive / edit, so public pages refresh right away (see src/lib/cache-tags.ts).
import "server-only";
import { and, arrayContains, asc, count, desc, eq, gte, inArray, isNull, lt, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { AMENITIES, type Amenity, type ListingCosts, type RentalTerms } from "@/domain/listing-features";
import { listingImages, listings, propertyRequests, users, wards } from "@/db/schema";
import { TAGS } from "@/lib/cache-tags";
import { listingImageUrl } from "@/lib/image-url";
import { idSuffix } from "@/lib/slug";
import { areaBounds, PAGE_SIZE, priceBounds, type PropertyType, type SearchFilters } from "@/lib/search-params";

const PREVIEW_PHOTOS = 5;

// First few photos for cards, in display order (first = cover).
const photoPaths = sql<string[]>`array(
  select ${listingImages.storagePath} from ${listingImages}
  where ${listingImages.listingId} = ${listings.id}
  order by ${listingImages.sortOrder}, ${listingImages.createdAt}
  limit ${PREVIEW_PHOTOS})`;

const baseColumns = {
  id: listings.id,
  slug: listings.slug,
  title: listings.title,
  type: listings.propertyType,
  monthlyPrice: listings.monthlyPrice,
  areaSqm: listings.areaSqm,
  bedrooms: listings.bedrooms,
  bathrooms: listings.bathrooms,
  street: listings.street,
  wardName: wards.name,
  wardSlug: wards.slug,
  publishedAt: listings.publishedAt,
  isNew: sql<boolean>`${listings.publishedAt} > now() - interval '7 days'`,
};
/** Columns for a listing card; also used by the saved-listings page (uncached, per user). */
export const cardColumns = { ...baseColumns, photoPaths };

type CardRow = { photoPaths: string[] } & Omit<PublicListingCard, "images">;

export type PublicListingCard = {
  id: string;
  slug: string;
  title: string;
  type: PropertyType;
  monthlyPrice: number;
  areaSqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  street: string | null;
  wardName: string;
  wardSlug: string;
  publishedAt: Date | null;
  isNew: boolean;
  images: string[];
};

export function toCard({ photoPaths, ...row }: CardRow): PublicListingCard {
  return { ...row, images: photoPaths.map(listingImageUrl) };
}

const published = eq(listings.status, "published");

// ---------- Wards ----------

export async function getWards() {
  "use cache";
  cacheTag(TAGS.wards);
  cacheLife("days");
  return db
    .select({ id: wards.id, name: wards.name, slug: wards.slug, formerArea: wards.formerArea })
    .from(wards)
    .orderBy(asc(wards.sortOrder));
}

export async function getWardBySlug(slug: string) {
  return (await getWards()).find((w) => w.slug === slug) ?? null;
}

// ---------- Lists ----------

const newestFirst = [desc(listings.publishedAt), desc(listings.id)];
// Equal prices / sizes fall back to newest first, so pages never repeat or skip a listing.
const ORDER_BY = {
  "price-asc": [asc(listings.monthlyPrice), ...newestFirst],
  "price-desc": [desc(listings.monthlyPrice), ...newestFirst],
  "area-desc": [sql`${listings.areaSqm} desc nulls last`, ...newestFirst],
};

/** Filtered, paginated published listings, newest first unless `sort` says otherwise. */
export async function searchListings(f: SearchFilters, pageSize = PAGE_SIZE) {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");

  const { min, max } = priceBounds(f.priceRange);
  const where: SQL[] = [published];
  if (f.wardSlug) where.push(eq(wards.slug, f.wardSlug));
  if (f.type) where.push(eq(listings.propertyType, f.type));
  if (min !== null) where.push(gte(listings.monthlyPrice, min));
  if (max !== null) where.push(lt(listings.monthlyPrice, max));
  if (f.minBedrooms) where.push(gte(listings.bedrooms, f.minBedrooms));
  // Optional fields: a listing that leaves one empty does not match a filter on it…
  const area = areaBounds(f.areaRange);
  if (area.min !== null) where.push(gte(listings.areaSqm, area.min));
  if (area.max !== null) where.push(lt(listings.areaSqm, area.max));
  if (f.furnishing) where.push(eq(listings.furnishing, f.furnishing));
  if (f.amenities) where.push(arrayContains(listings.amenities, f.amenities));
  // …except the move-in date, where empty means "available now".
  if (f.availableBy) where.push(or(isNull(listings.availableFrom), lte(listings.availableFrom, f.availableBy))!);

  const [rows, [{ total }]] = await Promise.all([
    db.select(cardColumns).from(listings).innerJoin(wards, eq(wards.id, listings.wardId))
      .where(and(...where))
      .orderBy(...(f.sort ? ORDER_BY[f.sort] : newestFirst))
      .limit(pageSize)
      .offset((f.page - 1) * pageSize),
    db.select({ total: count() }).from(listings).innerJoin(wards, eq(wards.id, listings.wardId)).where(and(...where)),
  ]);
  return { items: rows.map(toCard), total, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Homepage rows: latest listings of each ward (optionally one type only). */
export async function latestByWard(type?: PropertyType, perWard = 10) {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");
  const wardList = await getWards();
  const rows = await Promise.all(
    wardList.map(async (ward) => ({
      ward,
      items: (await searchListings({ wardSlug: ward.slug, type, page: 1 }, perWard)).items,
    })),
  );
  return rows.filter((r) => r.items.length > 0);
}

/** Other published listings in the same ward, same type first. */
export async function getSimilarListings(listingId: string, wardId: number, type: PropertyType, limit = 8) {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");
  const rows = await db.select(cardColumns).from(listings).innerJoin(wards, eq(wards.id, listings.wardId))
    .where(and(published, eq(listings.wardId, wardId), ne(listings.id, listingId)))
    .orderBy(sql`${listings.propertyType} = ${type} desc`, desc(listings.publishedAt))
    .limit(limit);
  return rows.map(toCard);
}

/** Published-listing count per ward (for search facets and the sitemap). */
export async function countByWard() {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");
  const rows = await db.select({ wardId: listings.wardId, n: count() }).from(listings)
    .where(published).groupBy(listings.wardId);
  return new Map(rows.map((r) => [r.wardId, r.n]));
}

// ---------- One listing ----------

export type ListingLookup =
  | { kind: "published"; listing: PublicListingDetail }
  | { kind: "moved"; slug: string } // title changed: 301 to the new slug
  | { kind: "archived"; title: string; wardId: number; wardName: string; wardSlug: string; type: PropertyType; id: string }
  | { kind: "missing" };

export type PublicListingDetail = Omit<PublicListingCard, "images"> & RentalTerms & ListingCosts & {
  description: string | null;
  wardId: number;
  updatedAt: Date;
  images: string[];
};

const isAmenity = (a: string): a is Amenity => (AMENITIES as readonly string[]).includes(a);

/**
 * Find a listing by URL slug. The exact slug is tried first; otherwise the 6-char id suffix
 * at the end of the slug identifies the listing (old URL after a title change → "moved").
 * Drafts are never visible.
 */
export async function getListingBySlug(slug: string): Promise<ListingLookup> {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");

  const suffix = /-([0-9a-f]{6})$/.exec(slug)?.[1];
  if (!suffix) return { kind: "missing" };

  const candidates = await db
    .select({
      id: listings.id, slug: listings.slug, status: listings.status, title: listings.title,
      type: listings.propertyType, wardId: listings.wardId, wardName: wards.name, wardSlug: wards.slug,
    })
    .from(listings)
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .where(and(
      inArray(listings.status, ["published", "archived"]),
      sql`right(replace(${listings.id}::text, '-', ''), 6) = ${suffix}`,
    ));

  const match = candidates.find((c) => c.slug === slug) ?? candidates.find((c) => idSuffix(c.id) === suffix);
  if (!match) return { kind: "missing" };
  if (match.slug !== slug) return { kind: "moved", slug: match.slug };
  if (match.status === "archived") {
    const { id, title, wardId, wardName, wardSlug, type } = match;
    return { kind: "archived", id, title, wardId, wardName, wardSlug, type };
  }

  cacheTag(TAGS.listing(match.id));
  const [row] = await db
    .select({
      ...baseColumns, description: listings.description, wardId: listings.wardId, updatedAt: listings.updatedAt,
      depositMonths: listings.depositMonths, minLeaseMonths: listings.minLeaseMonths,
      furnishing: listings.furnishing, availableFrom: listings.availableFrom, amenities: listings.amenities,
      electricityPrice: listings.electricityPrice, waterPrice: listings.waterPrice,
      waterUnit: listings.waterUnit, managementFee: listings.managementFee,
    })
    .from(listings)
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .where(and(eq(listings.id, match.id), published))
    .limit(1);
  if (!row) return { kind: "missing" };

  const images = await db.select({ path: listingImages.storagePath }).from(listingImages)
    .where(eq(listingImages.listingId, match.id))
    .orderBy(asc(listingImages.sortOrder), asc(listingImages.createdAt));

  return {
    kind: "published",
    listing: {
      ...row,
      amenities: row.amenities.filter(isAmenity), // the DB CHECK allows only these keys; this narrows the type
      images: images.map((i) => listingImageUrl(i.path)),
    },
  };
}

/** Who manages a published listing (spec §4): name, picture and number of published listings, nothing else. */
export async function getListingAgent(listingId: string) {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");
  const [agent] = await db.select({ id: users.id, name: users.name, avatarPath: users.avatarPath }).from(listings)
    .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
    .innerJoin(users, eq(users.id, propertyRequests.assignedAgentId))
    .where(and(eq(listings.id, listingId), published, eq(users.isActive, true)))
    .limit(1);
  if (!agent) return null;
  const [{ n }] = await db.select({ n: count() }).from(listings)
    .innerJoin(propertyRequests, eq(propertyRequests.id, listings.propertyRequestId))
    .where(and(published, eq(propertyRequests.assignedAgentId, agent.id)));
  return { name: agent.name, avatarPath: agent.avatarPath, listingCount: n };
}

// ---------- Build-time / sitemap ----------

/** Slugs to prerender at build. Never empty (Cache Components requires ≥ 1 param). */
export async function popularListingSlugs(limit = 50) {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");
  const rows = await db.select({ slug: listings.slug }).from(listings).where(published)
    .orderBy(desc(listings.publishedAt)).limit(limit);
  return rows.map((r) => r.slug);
}

export async function sitemapListings() {
  "use cache";
  cacheTag(TAGS.listings);
  cacheLife("hours");
  return db.select({ slug: listings.slug, updatedAt: listings.updatedAt }).from(listings)
    .where(published).orderBy(desc(listings.publishedAt));
}
