// Pure rules for the admin area (spec §9). No DB, no Next.js.
// Also imported by src/db/schema.ts (relative path), so keep it free of "@/" imports.
import type { RequestStatus } from "./property-request";

export const ADMIN_ACTIONS = ["create_agent", "edit_agent", "lock", "unlock", "handover", "reset_link", "take_down"] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

export const REASON_REQUIRED = ["lock", "unlock", "handover", "take_down"] as const satisfies readonly AdminAction[];

/** An Agent's open work: what a handover moves, and what stops an ordinary lock. */
export const OPEN_WORK_STATUSES = ["accepted", "needs_changes", "approved"] as const satisfies readonly RequestStatus[];

export const CUSTOMER_ROLES = ["client", "host"] as const;

/** "Nguyễn Đức" → "nguyen duc". The search query does the same to the stored name in SQL. */
export function foldAccents(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/đ/g, "d");
}
