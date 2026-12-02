// Pure rules for Enquiries (spec §5). No DB, no Next.js: unit-tested on their own.

export type EnquiryStatus = "new" | "contacted" | "closed";
export type EnquiryAction = "mark_contacted" | "close";

/** The one transition table: new → contacted → closed. Anything else is invalid. */
export const ENQUIRY_TRANSITIONS: Record<EnquiryAction, { from: EnquiryStatus; to: EnquiryStatus }> = {
  mark_contacted: { from: "new", to: "contacted" },
  close: { from: "contacted", to: "closed" },
};

export function canTransitionEnquiry(status: EnquiryStatus, action: EnquiryAction):
  | { ok: true; to: EnquiryStatus }
  | { ok: false } {
  const rule = ENQUIRY_TRANSITIONS[action];
  return status === rule.from ? { ok: true, to: rule.to } : { ok: false };
}

/** The next step an Agent can take, for the inbox buttons (null when closed). */
export function nextEnquiryAction(status: EnquiryStatus): EnquiryAction | null {
  return (Object.keys(ENQUIRY_TRANSITIONS) as EnquiryAction[]).find((a) => ENQUIRY_TRANSITIONS[a].from === status) ?? null;
}

// ---------- Messages (spec §5) ----------

export const MESSAGE_MAX_LENGTH = 1000;

/**
 * What sending a message does to the enquiry: closed is read-only, and the Agent's
 * first reply counts as "contacted" (same transition as the button).
 */
export function messageEffect(status: EnquiryStatus, side: "client" | "agent"):
  | { ok: true; action: EnquiryAction | null }
  | { ok: false } {
  if (status === "closed") return { ok: false };
  return { ok: true, action: side === "agent" && status === "new" ? "mark_contacted" : null };
}

// ---------- Anti-spam (architecture §5: rate-limit enquiry submission) ----------

export const ENQUIRY_LIMIT_PER_HOUR = 5;

export type EnquiryGate =
  | { ok: true }
  | { ok: false; error: "LISTING_NOT_PUBLISHED" | "ALREADY_OPEN" | "RATE_LIMITED" };

/**
 * May this Client send an enquiry now?
 * - only on published listings
 * - one open (new / contacted) enquiry per listing: no duplicates from double clicks
 * - at most ENQUIRY_LIMIT_PER_HOUR in the last hour, across all listings
 */
export function canSendEnquiry(input: { listingStatus: string; hasOpenOnListing: boolean; sentLastHour: number }): EnquiryGate {
  if (input.listingStatus !== "published") return { ok: false, error: "LISTING_NOT_PUBLISHED" };
  if (input.hasOpenOnListing) return { ok: false, error: "ALREADY_OPEN" };
  if (input.sentLastHour >= ENQUIRY_LIMIT_PER_HOUR) return { ok: false, error: "RATE_LIMITED" };
  return { ok: true };
}
