import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { cardColumns, toCard } from "@/db/queries/public-listings";
import { listings, savedListings, wards } from "@/db/schema";
import type { Actor } from "@/domain/property-request";
import { ForbiddenError, NotFoundError } from "@/lib/errors";

// Saved listings (spec §1: Clients log in to save listings). client_id always comes from the session.

function assertClient(actor: Actor) {
  if (actor.role !== "client") throw new ForbiddenError("Chỉ tài khoản người thuê mới lưu được tin");
}

/** Save a published listing. Saving twice is harmless (primary key + DO NOTHING). */
export async function saveListing(actor: Actor, listingId: string) {
  assertClient(actor);
  const [row] = await db.select({ id: listings.id }).from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.status, "published"))).limit(1);
  if (!row) throw new NotFoundError("Không tìm thấy tin đăng");
  await db.insert(savedListings).values({ clientId: actor.id, listingId }).onConflictDoNothing();
}

/** Unsave works for any listing, including ones archived since they were saved. */
export async function unsaveListing(actor: Actor, listingId: string) {
  assertClient(actor);
  await db.delete(savedListings).where(and(eq(savedListings.clientId, actor.id), eq(savedListings.listingId, listingId)));
}

/** Ids only: lets cached public pages light up the hearts on the client. */
export async function listSavedIds(actor: Actor) {
  if (actor.role !== "client") return [];
  const rows = await db.select({ id: savedListings.listingId }).from(savedListings).where(eq(savedListings.clientId, actor.id));
  return rows.map((r) => r.id);
}

/** Saved page: published listings as cards, plus titles of ones taken down since. */
export async function listSavedListings(actor: Actor) {
  assertClient(actor);
  const rows = await db
    .select({ ...cardColumns, status: listings.status })
    .from(savedListings)
    .innerJoin(listings, eq(listings.id, savedListings.listingId))
    .innerJoin(wards, eq(wards.id, listings.wardId))
    .where(eq(savedListings.clientId, actor.id))
    .orderBy(desc(savedListings.createdAt));

  return {
    available: rows.filter((r) => r.status === "published").map((r) => toCard(r)),
    // Drafts (reopened for editing) and archived listings are not public: show the title only.
    unavailable: rows.filter((r) => r.status !== "published").map((r) => ({ id: r.id, title: r.title })),
  };
}
