// Pure rules for notifications (spec §10). No DB, no Next.js.
// Also imported by src/db/schema.ts (relative path), so keep it free of "@/" imports.
import type { Actor } from "./property-request";
import type { ViewingAction } from "./viewing";

export const NOTIFICATION_KINDS = [
  "message", "enquiry_new",
  "viewing_booked", "viewing_accepted", "viewing_confirmed", "viewing_proposed", "viewing_declined", "viewing_cancelled",
  "request_new", "request_resubmitted", "request_cancelled",
  "request_accepted", "request_needs_changes", "request_approved", "request_rejected", "listing_published",
  "handover", "report_new", "report_resolved",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** What the other side is told about each viewing step. */
export const VIEWING_NOTIFICATION: Record<ViewingAction, NotificationKind> = {
  confirm: "viewing_confirmed", propose: "viewing_proposed", decline: "viewing_declined",
  accept: "viewing_accepted", cancel: "viewing_cancelled",
};

/** The page a notification is about. Opening that page marks it as read. */
export function notificationHref(kind: NotificationKind, role: Actor["role"], targetId: string): string {
  switch (kind) {
    case "report_new": return `/admin/reports/${targetId}`;
    case "report_resolved": return "/account/reports";
    case "handover": return "/agent/requests";
    case "request_new":
    case "request_resubmitted":
    case "request_cancelled": return `/agent/requests/${targetId}`;
    case "request_accepted":
    case "request_needs_changes":
    case "request_approved":
    case "request_rejected":
    case "listing_published": return `/host/requests/${targetId}`;
    default: return role === "agent" ? `/agent/enquiries/${targetId}` : `/account/enquiries/${targetId}`;
  }
}
