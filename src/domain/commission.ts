// Pure rules for an Agent's commission (spec §3 "Commission"). No DB, no Next.js.
import type { RequestStatus } from "./property-request";

/** Requests whose commission counts: rejected and cancelled ones do not. */
export const COMMISSION_STATUSES = ["accepted", "needs_changes", "approved"] as const satisfies readonly RequestStatus[];

/** receivedMonth: "YYYY-MM" in Vietnam time, null until received. */
type Row = { amount: number | null; receivedMonth: string | null };

/** The last `count` months in Vietnam time as "YYYY-MM", current month first. */
export function recentMonths(now: Date, count = 12): string[] {
  const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000); // Vietnam is UTC+7 all year
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
}

/** `month` = "YYYY-MM", or null for all months. */
export function commissionTotals(rows: Row[], month: string | null = null) {
  const sum = (list: Row[]) => list.reduce((total, r) => total + (r.amount ?? 0), 0);
  const received = rows.filter((r) => r.receivedMonth);
  return {
    expected: sum(rows.filter((r) => !r.receivedMonth)),
    receivedInMonth: sum(received.filter((r) => !month || r.receivedMonth === month)),
    received: sum(received),
  };
}
