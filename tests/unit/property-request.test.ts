import { describe, expect, it } from "vitest";
import { canEdit, canTransition, type Actor, type RequestState, type RequestStatus } from "@/domain/property-request";

const host: Actor = { id: "host-1", role: "host" };
const otherHost: Actor = { id: "host-2", role: "host" };
const agent: Actor = { id: "agent-1", role: "agent" };
const otherAgent: Actor = { id: "agent-2", role: "agent" };

const req = (status: RequestStatus, assignedAgentId: string | null = null): RequestState => ({
  status,
  hostId: host.id,
  assignedAgentId,
});

describe("claim", () => {
  it("any agent can claim a pending request", () => {
    expect(canTransition(req("pending"), "claim", agent)).toEqual({ ok: true, to: "accepted" });
  });
  it("cannot claim an already assigned request", () => {
    expect(canTransition(req("accepted", agent.id), "claim", otherAgent)).toMatchObject({ ok: false });
  });
  it("a host cannot claim", () => {
    expect(canTransition(req("pending"), "claim", host)).toEqual({ ok: false, error: "FORBIDDEN" });
  });
});

describe("reject without claiming", () => {
  it("any agent can reject a pending request, with a reason", () => {
    expect(canTransition(req("pending"), "reject", agent, "Sai địa chỉ")).toEqual({ ok: true, to: "rejected" });
    expect(canTransition(req("pending"), "reject", agent)).toEqual({ ok: false, error: "REASON_REQUIRED" });
  });
  it("not once another agent has it, and never for a host", () => {
    expect(canTransition(req("accepted", agent.id), "reject", otherAgent, "Sai địa chỉ")).toEqual({ ok: false, error: "FORBIDDEN" });
    expect(canTransition(req("pending"), "reject", host, "Sai địa chỉ")).toEqual({ ok: false, error: "FORBIDDEN" });
  });
  it("not after the host cancelled", () => {
    expect(canTransition(req("cancelled"), "reject", agent, "Sai địa chỉ")).toEqual({ ok: false, error: "INVALID_STATUS" });
  });
});

describe("agent review", () => {
  it("assigned agent can approve", () => {
    expect(canTransition(req("accepted", agent.id), "approve", agent)).toEqual({ ok: true, to: "approved" });
  });
  it("another agent cannot review", () => {
    expect(canTransition(req("accepted", agent.id), "approve", otherAgent)).toEqual({ ok: false, error: "FORBIDDEN" });
  });
  it("request changes and reject need a reason", () => {
    expect(canTransition(req("accepted", agent.id), "request_changes", agent, "  ")).toEqual({ ok: false, error: "REASON_REQUIRED" });
    expect(canTransition(req("accepted", agent.id), "reject", agent)).toEqual({ ok: false, error: "REASON_REQUIRED" });
    expect(canTransition(req("accepted", agent.id), "reject", agent, "Ảnh không rõ")).toEqual({ ok: true, to: "rejected" });
  });
  it("cannot approve a pending request", () => {
    expect(canTransition(req("pending", agent.id), "approve", agent)).toEqual({ ok: false, error: "INVALID_STATUS" });
  });
});

describe("host actions", () => {
  it("resubmit goes back to accepted", () => {
    expect(canTransition(req("needs_changes", agent.id), "resubmit", host)).toEqual({ ok: true, to: "accepted" });
  });
  it("cannot resubmit a pending request", () => {
    expect(canTransition(req("pending"), "resubmit", host)).toEqual({ ok: false, error: "INVALID_STATUS" });
  });
  it.each(["pending", "accepted", "needs_changes"] as const)("can cancel from %s", (s) => {
    expect(canTransition(req(s), "cancel", host)).toEqual({ ok: true, to: "cancelled" });
  });
  it.each(["approved", "rejected", "cancelled"] as const)("cannot cancel from final %s", (s) => {
    expect(canTransition(req(s), "cancel", host)).toEqual({ ok: false, error: "INVALID_STATUS" });
  });
  it("another host cannot cancel", () => {
    expect(canTransition(req("pending"), "cancel", otherHost)).toEqual({ ok: false, error: "FORBIDDEN" });
  });
});

describe("canEdit", () => {
  it("only in pending / needs_changes", () => {
    expect(canEdit(req("pending"), host)).toBe(true);
    expect(canEdit(req("needs_changes"), host)).toBe(true);
    expect(canEdit(req("accepted"), host)).toBe(false);
    expect(canEdit(req("approved"), host)).toBe(false);
  });
  it("never for another host", () => {
    expect(canEdit(req("pending"), otherHost)).toBe(false);
  });
});
