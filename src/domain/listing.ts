// Pure rules for Listings (spec §4). No DB, no Next.js: unit-tested on their own.

export type ListingStatus = "draft" | "published" | "archived";

export type ListingAction = "publish" | "archive" | "reopen";

/** The one transition table. Anything not listed here is invalid. */
export const LISTING_TRANSITIONS: Record<ListingAction, { from: ListingStatus; to: ListingStatus }> = {
  publish: { from: "draft", to: "published" },
  archive: { from: "published", to: "archived" },
  reopen:  { from: "archived", to: "draft" }, // edit, then publish again
};

/** Content may be edited in these statuses. On a published listing the change is public at once (spec §4). */
export const EDITABLE_LISTING_STATUSES: readonly ListingStatus[] = ["draft", "published"];

export function canEditListing(status: ListingStatus) {
  return EDITABLE_LISTING_STATUSES.includes(status);
}

/** Photos change in draft only, so a published listing always keeps at least one. */
export function canEditPhotos(status: ListingStatus) {
  return status === "draft";
}

/** What publishing needs (docs/database.md → listings). */
export type PublishInput = {
  title: string | null;
  monthlyPrice: number | null;
  wardId: number | null;
  imageCount: number;
};

/** Missing requirements, as Vietnamese labels for the UI. Empty = ready to publish. */
export function missingForPublish(l: PublishInput): string[] {
  const missing: string[] = [];
  if (!l.title?.trim()) missing.push("Tiêu đề");
  if (!l.monthlyPrice || l.monthlyPrice <= 0) missing.push("Giá thuê");
  if (!l.wardId) missing.push("Phường");
  if (l.imageCount < 1) missing.push("Ít nhất 1 ảnh");
  return missing;
}

export type ListingCheck =
  | { ok: true; to: ListingStatus }
  | { ok: false; error: "INVALID_STATUS" }
  | { ok: false; error: "INCOMPLETE"; missing: string[] };

export function canTransitionListing(status: ListingStatus, action: ListingAction, content?: PublishInput): ListingCheck {
  const rule = LISTING_TRANSITIONS[action];
  if (status !== rule.from) return { ok: false, error: "INVALID_STATUS" };
  if (action === "publish") {
    const missing = content ? missingForPublish(content) : ["Nội dung"];
    if (missing.length > 0) return { ok: false, error: "INCOMPLETE", missing };
  }
  return { ok: true, to: rule.to };
}
