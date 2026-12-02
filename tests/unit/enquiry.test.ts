import { describe, expect, it } from "vitest";
import { canSendEnquiry, canTransitionEnquiry, ENQUIRY_LIMIT_PER_HOUR, messageEffect, nextEnquiryAction } from "@/domain/enquiry";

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

describe("messageEffect", () => {
  it("the Agent's first reply marks the enquiry as contacted", () => {
    expect(messageEffect("new", "agent")).toEqual({ ok: true, action: "mark_contacted" });
    expect(messageEffect("contacted", "agent")).toEqual({ ok: true, action: null });
  });

  it("the Client's messages never change the status", () => {
    expect(messageEffect("new", "client")).toEqual({ ok: true, action: null });
    expect(messageEffect("contacted", "client")).toEqual({ ok: true, action: null });
  });

  it("closed is read-only for both", () => {
    expect(messageEffect("closed", "client").ok).toBe(false);
    expect(messageEffect("closed", "agent").ok).toBe(false);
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
