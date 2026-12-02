// Pure rules for Property Requests (spec §3). No DB, no Next.js: unit-tested on their own.

export type RequestStatus = "pending" | "accepted" | "needs_changes" | "approved" | "rejected" | "cancelled";

export type RequestAction = "claim" | "request_changes" | "approve" | "reject" | "resubmit" | "cancel";

export type Actor = { id: string; role: "host" | "agent" | "client" | "admin" };

/** The parts of a request the rules need. */
export type RequestState = { status: RequestStatus; hostId: string; assignedAgentId: string | null };

type Rule = { from: readonly RequestStatus[]; to: RequestStatus; by: "host" | "agent" };

/** The one transition table. Anything not listed here is invalid. */
export const TRANSITIONS: Record<RequestAction, Rule> = {
  claim:           { from: ["pending"], to: "accepted", by: "agent" },
  request_changes: { from: ["accepted"], to: "needs_changes", by: "agent" },
  approve:         { from: ["accepted"], to: "approved", by: "agent" },
  reject:          { from: ["pending", "accepted"], to: "rejected", by: "agent" },
  resubmit:        { from: ["needs_changes"], to: "accepted", by: "host" }, // same Agent stays assigned
  cancel:          { from: ["pending", "accepted", "needs_changes"], to: "cancelled", by: "host" },
};

const REASON_REQUIRED: readonly RequestAction[] = ["request_changes", "reject"];

/** Statuses in which the Host may edit the content. */
export const EDITABLE_STATUSES: readonly RequestStatus[] = ["pending", "needs_changes"];

export type TransitionCheck =
  | { ok: true; to: RequestStatus }
  | { ok: false; error: "FORBIDDEN" | "INVALID_STATUS" | "REASON_REQUIRED" };

/** Is this actor allowed to act on this request at all (ignoring status)? */
function isAllowedActor(req: RequestState, action: RequestAction, actor: Actor): boolean {
  const rule = TRANSITIONS[action];
  if (actor.role !== rule.by) return false;
  if (rule.by === "host") return req.hostId === actor.id;
  // Agent: anyone may claim or reject an unassigned request; only the assigned Agent reviews it after that.
  if (action === "claim") return req.assignedAgentId === null;
  if (action === "reject" && req.assignedAgentId === null) return true;
  return req.assignedAgentId === actor.id;
}

export function canTransition(
  req: RequestState,
  action: RequestAction,
  actor: Actor,
  reason?: string | null,
): TransitionCheck {
  if (!isAllowedActor(req, action, actor)) return { ok: false, error: "FORBIDDEN" };

  const rule = TRANSITIONS[action];
  if (!rule.from.includes(req.status)) return { ok: false, error: "INVALID_STATUS" };

  if (REASON_REQUIRED.includes(action) && !reason?.trim()) return { ok: false, error: "REASON_REQUIRED" };

  return { ok: true, to: rule.to };
}

/** Host may edit content only on their own request in pending / needs_changes. */
export function canEdit(req: RequestState, actor: Actor): boolean {
  return actor.role === "host" && req.hostId === actor.id && EDITABLE_STATUSES.includes(req.status);
}

/** Which buttons to show the Host (UI hint only; the service re-checks). */
export function hostActions(req: RequestState, actor: Actor) {
  return {
    edit: canEdit(req, actor),
    resubmit: canTransition(req, "resubmit", actor).ok,
    cancel: canTransition(req, "cancel", actor).ok,
  };
}
