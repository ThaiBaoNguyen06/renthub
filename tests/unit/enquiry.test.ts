import { describe, expect, it } from "vitest";
import { canSendEnquiry, canTransitionEnquiry, ENQUIRY_LIMIT_PER_HOUR, nextEnquiryAction } from "@/domain/enquiry";

describe("enquiry transitions", () => {
  it("follows new → contacted → closed", () => {
    expect(canTransitionEnquiry("new", "mark_contacted")).toEqual({ ok: true, to: "contacted" });
    expect(canTransitionEnquiry("contacted", "close")).toEqual({ ok: true, to: "closed" });
  });

  it("rejects skips, repeats and going back", () => {
    expect(canTransitionEnquiry("new", "close").ok).toBe(false);
    expect(canTransitionEnquiry("contacted", "mark_contacted").ok).toBe(false);
    expect(canTransitionEnquiry("closed", "close").ok).toBe(false);
    expect(canTransitionEnquiry("closed", "mark_contacted").ok).toBe(false);
  });

  it("next action for the inbox", () => {
    expect(nextEnquiryAction("new")).toBe("mark_contacted");
    expect(nextEnquiryAction("contacted")).toBe("close");
    expect(nextEnquiryAction("closed")).toBeNull();
  });
});

describe("canSendEnquiry", () => {
  const ok = { listingStatus: "published", hasOpenOnListing: false, sentLastHour: 0 };

  it("allows a first enquiry on a published listing", () => {
    expect(canSendEnquiry(ok)).toEqual({ ok: true });
  });

  it("blocks draft and archived listings", () => {
    expect(canSendEnquiry({ ...ok, listingStatus: "draft" })).toEqual({ ok: false, error: "LISTING_NOT_PUBLISHED" });
    expect(canSendEnquiry({ ...ok, listingStatus: "archived" })).toEqual({ ok: false, error: "LISTING_NOT_PUBLISHED" });
  });

  it("blocks a second open enquiry on the same listing", () => {
    expect(canSendEnquiry({ ...ok, hasOpenOnListing: true })).toEqual({ ok: false, error: "ALREADY_OPEN" });
  });

  it("rate-limits per hour", () => {
    expect(canSendEnquiry({ ...ok, sentLastHour: ENQUIRY_LIMIT_PER_HOUR - 1 }).ok).toBe(true);
    expect(canSendEnquiry({ ...ok, sentLastHour: ENQUIRY_LIMIT_PER_HOUR })).toEqual({ ok: false, error: "RATE_LIMITED" });
  });
});
