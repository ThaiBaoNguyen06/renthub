// Pure rules for Reports (spec §7). No DB, no Next.js.
// Also imported by src/db/schema.ts (relative path), so keep it free of "@/" imports.

export const REPORT_REASONS = ["false_info", "scam", "agent", "website", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ["new", "in_progress", "resolved"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_ACTIONS = ["start", "resolve"] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

/** The one transition table: new → in_progress → resolved. Anything else is invalid. */
export const REPORT_TRANSITIONS: Record<ReportAction, { from: ReportStatus; to: ReportStatus }> = {
  start: { from: "new", to: "in_progress" },
  resolve: { from: "in_progress", to: "resolved" },
};

/** An open report older than this is shown as overdue to the admin. */
export const REPORT_OVERDUE_DAYS = 2;
