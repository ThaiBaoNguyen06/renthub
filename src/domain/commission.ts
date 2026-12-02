// Pure rules for an Agent's commission (spec §3 "Commission"). No DB, no Next.js.
import type { RequestStatus } from "./property-request";

/** Requests whose commission counts: rejected and cancelled ones do not. */
export const COMMISSION_STATUSES = ["accepted", "needs_changes", "approved"] as const satisfies readonly RequestStatus[];

type Row = { amount: number | null; receivedAt: Date | null; receivedThisMonth: boolean };

export function commissionTotals(rows: Row[]) {
  const sum = (list: Row[]) => list.reduce((total, r) => total + (r.amount ?? 0), 0);
  const received = rows.filter((r) => r.receivedAt);
  return {
    expected: sum(rows.filter((r) => !r.receivedAt)),
    receivedThisMonth: sum(received.filter((r) => r.receivedThisMonth)),
    received: sum(received),
  };
}
