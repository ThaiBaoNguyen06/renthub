import { describe, expect, it } from "vitest";
import { bookableDays, canTransitionViewing, isBookable, isLive, needsReason, toStartsAt, viewingActions, type ViewingStatus } from "@/domain/viewing";

const now = new Date("2026-12-02T10:10:00+07:00");
const later = toStartsAt("2026-12-04", "10:00");
const at = (status: ViewingStatus, startsAt = later) => ({ status, startsAt });

describe("viewing transitions", () => {
  it("agent answers a booking", () => {
    expect(viewingActions(at("pending"), "agent", now)).toEqual(["confirm", "propose", "decline"]);
    expect(canTransitionViewing(at("pending"), "decline", "agent", now)).toEqual({ ok: true, to: "declined" });
    expect(viewingActions(at("confirmed"), "agent", now)).toEqual(["propose", "cancel"]);
    expect(viewingActions(at("proposed"), "agent", now)).toEqual(["cancel"]);
  });

  it("client can only accept a proposal and cancel", () => {
    expect(viewingActions(at("pending"), "client", now)).toEqual(["cancel"]);
    expect(viewingActions(at("proposed"), "client", now)).toEqual(["accept", "cancel"]);
    expect(canTransitionViewing(at("pending"), "confirm", "client", now)).toEqual({ ok: false, error: "INVALID" });
  });

  it("nothing changes once it is final or has started", () => {
    for (const status of ["declined", "cancelled"] as const) {
      expect(viewingActions(at(status), "agent", now)).toEqual([]);
      expect(viewingActions(at(status), "client", now)).toEqual([]);
    }
    expect(canTransitionViewing(at("confirmed", now), "cancel", "client", now)).toEqual({ ok: false, error: "STARTED" });
    expect(isLive(at("confirmed", now), now)).toBe(false);
  });

  it("only the agent owes a reason", () => {
    expect(needsReason("decline", "agent")).toBe(true);
    expect(needsReason("cancel", "agent")).toBe(true);
    expect(needsReason("cancel", "client")).toBe(false);
    expect(needsReason("confirm", "agent")).toBe(false);
  });
});

describe("bookable times", () => {
  it("2 hours to 14 days ahead, 8:00–19:30, on the half hour", () => {
    expect(isBookable(toStartsAt("2026-12-02", "12:00"), now)).toBe(false); // 1h50 ahead
    expect(isBookable(toStartsAt("2026-12-02", "12:30"), now)).toBe(true);
    expect(isBookable(toStartsAt("2026-12-16", "10:00"), now)).toBe(true);
    expect(isBookable(toStartsAt("2026-12-16", "10:30"), now)).toBe(false); // over 14 days
    expect(isBookable(toStartsAt("2026-12-04", "07:30"), now)).toBe(false);
    expect(isBookable(toStartsAt("2026-12-04", "19:30"), now)).toBe(true);
    expect(isBookable(toStartsAt("2026-12-04", "20:00"), now)).toBe(false);
    expect(isBookable(toStartsAt("2026-12-04", "10:15"), now)).toBe(false);
    expect(isBookable(new Date("nonsense"), now)).toBe(false);
  });

  it("the form only offers bookable times, and no empty day", () => {
    const days = bookableDays(now);
    expect(days[0]).toMatchObject({ date: "2026-12-02" });
    expect(days[0].times[0]).toBe("12:30");
    expect(days.at(-1)).toMatchObject({ date: "2026-12-16" });
    const evening = bookableDays(new Date("2026-12-02T18:00:00+07:00"));
    expect(evening[0].date).toBe("2026-12-03");
  });
});
