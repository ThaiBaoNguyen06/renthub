"use server";

import { getCurrentUser } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { listSavedIds, saveListing, unsaveListing } from "@/services/saved-listing-service";
import { listingIdSchema } from "@/validators/listing";

// Called from the heart button on any page (cards, listing detail, saved page).
// Returns a result instead of redirecting, so the button can decide what to show.

export type SaveResult = { ok: true } | { ok: false; reason: "login" | "role" | "error"; message?: string };

/** Ids of the current Client's saved listings ([] for guests and other roles). */
export async function getSavedIdsAction(): Promise<string[]> {
  const user = await getCurrentUser();
  return user ? listSavedIds(user) : [];
}

export async function toggleSaveAction(listingId: string, save: boolean): Promise<SaveResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "login" };
  if (user.role !== "client") return { ok: false, reason: "role" };
  const id = listingIdSchema.safeParse(listingId);
  if (!id.success) return { ok: false, reason: "error", message: "Tin đăng không hợp lệ" };
  try {
    await (save ? saveListing(user, id.data) : unsaveListing(user, id.data));
  } catch (e) {
    return { ok: false, reason: "error", message: toUserMessage(e) };
  }
  return { ok: true };
}
