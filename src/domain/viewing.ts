// Pure rules for Viewings (spec §5 "Viewings"). No DB, no Next.js: unit-tested on their own.

export type ViewingStatus = "pending" | "proposed" | "confirmed" | "declined" | "cancelled";
export type ViewingAction = "confirm" | "propose" | "decline" | "accept" | "cancel";
export type ViewingSide = "client" | "agent";

/** Not final: these block a second booking, as long as the start time is still ahead. */
export const LIVE_STATUSES: ViewingStatus[] = ["pending", "proposed", "confirmed"];

/** The one transition table. Both sides may cancel; everything else belongs to one side. */
const TRANSITIONS: Record<ViewingAction, { by: Partial<Record<ViewingSide, ViewingStatus[]>>; to: ViewingStatus }> = {
  confirm: { by: { agent: ["pending"] }, to: "confirmed" },
  propose: { by: { agent: ["pending", "confirmed"] }, to: "proposed" },
  decline: { by: { agent: ["pending"] }, to: "declined" },
  accept: { by: { client: ["proposed"] }, to: "confirmed" },
  // A pending viewing is declined by the Agent, not cancelled.
  cancel: { by: { client: LIVE_STATUSES, agent: ["proposed", "confirmed"] }, to: "cancelled" },
};

export function isLive(v: { status: ViewingStatus; startsAt: Date }, now: Date) {
  return LIVE_STATUSES.includes(v.status) && v.startsAt > now;
}

export function canTransitionViewing(v: { status: ViewingStatus; startsAt: Date }, action: ViewingAction, side: ViewingSide, now: Date):
  | { ok: true; to: ViewingStatus }
  | { ok: false; error: "STARTED" | "INVALID" } {
  const rule = TRANSITIONS[action];
  if (!rule.by[side]?.includes(v.status)) return { ok: false, error: "INVALID" };
  if (v.startsAt <= now) return { ok: false, error: "STARTED" };
  return { ok: true, to: rule.to };
}

/** What this side can do now, for the buttons. */
export function viewingActions(v: { status: ViewingStatus; startsAt: Date }, side: ViewingSide, now: Date): ViewingAction[] {
  return (Object.keys(TRANSITIONS) as ViewingAction[]).filter((a) => canTransitionViewing(v, a, side, now).ok);
}

/** The Client must learn why the Agent said no. */
export const needsReason = (action: ViewingAction, side: ViewingSide) =>
  side === "agent" && (action === "decline" || action === "cancel");

// ---------- Bookable times (Vietnam time, UTC+7 all year) ----------

export const MIN_NOTICE_HOURS = 2;
export const MAX_DAYS_AHEAD = 14;
const HOUR = 3_600_000;
const VN_OFFSET = 7 * HOUR;

/** "08:00", "08:30" … "19:30": a viewing lasts 30 minutes and ends by 20:00. */
export const VIEWING_TIMES = Array.from({ length: 24 }, (_, i) =>
  `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

export const toStartsAt = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

export function isBookable(startsAt: Date, now: Date) {
  const ahead = startsAt.getTime() - now.getTime();
  if (!(ahead >= MIN_NOTICE_HOURS * HOUR && ahead <= MAX_DAYS_AHEAD * 24 * HOUR)) return false;
  const vn = new Date(startsAt.getTime() + VN_OFFSET).toISOString(); // "2026-12-05T10:00:00.000Z" = Vietnam wall clock
  return vn.endsWith(":00.000Z") && VIEWING_TIMES.includes(vn.slice(11, 16));
}

/** Days that still have a free start time, for the form. Other people's bookings are not considered. */
export function bookableDays(now: Date): { date: string; times: string[] }[] {
  return Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => {
    const date = new Date(now.getTime() + VN_OFFSET + i * 24 * HOUR).toISOString().slice(0, 10);
    return { date, times: VIEWING_TIMES.filter((t) => isBookable(toStartsAt(date, t), now)) };
  }).filter((d) => d.times.length > 0);
}
