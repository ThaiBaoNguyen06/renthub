import "server-only";
import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { rateLimits } from "@/db/schema";

// Fixed-window counters in Postgres (docs/database.md → rate_limits). Serverless instances
// share no memory, so the count must live in the database. Keys are hashed: no raw email/IP.

export const LIMITS = {
  loginEmail: { action: "login-email", max: 5, windowSec: 15 * 60 },
  loginIp: { action: "login-ip", max: 20, windowSec: 15 * 60 },
  registerIp: { action: "register-ip", max: 5, windowSec: 60 * 60 },
  passwordResetIp: { action: "password-reset-ip", max: 10, windowSec: 15 * 60 },
  passwordChange: { action: "password-change", max: 5, windowSec: 15 * 60 }, // subject: user id
  enquiryMessage: { action: "enquiry-message", max: 20, windowSec: 60 }, // subject: user id
  viewing: { action: "viewing", max: 10, windowSec: 60 * 60 }, // subject: user id
  propertyRequest: { action: "property-request", max: 10, windowSec: 24 * 60 * 60 }, // subject: user id
  imageUpload: { action: "image-upload", max: 60, windowSec: 60 * 60 }, // subject: user id
  // An open conversation asks about 12 times a minute, more while messages arrive: room for several tabs.
  messagePoll: { action: "message-poll", max: 120, windowSec: 60 }, // subject: user id
  notificationPoll: { action: "notification-poll", max: 60, windowSec: 60 }, // subject: user id; one tab asks 3 times a minute
  avatar: { action: "avatar", max: 10, windowSec: 60 * 60 }, // subject: user id
  report: { action: "report", max: 5, windowSec: 60 * 60 }, // subject: user id
} as const;

type Limit = (typeof LIMITS)[keyof typeof LIMITS];

const keyFor = (limit: Limit, subject: string) =>
  `${limit.action}:${createHash("sha256").update(subject.trim().toLowerCase()).digest("hex").slice(0, 64)}`;

/** Counts one attempt. Returns false once the limit for this window is exceeded. */
export async function hit(limit: Limit, subject: string): Promise<boolean> {
  const key = keyFor(limit, subject);
  const expired = sql`${rateLimits.windowStart} < now() - make_interval(secs => ${limit.windowSec})`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        windowStart: sql`case when ${expired} then now() else ${rateLimits.windowStart} end`,
      },
    })
    .returning({ count: rateLimits.count });

  if (Math.random() < 0.01) {
    // Housekeeping now and then: old windows are useless.
    await db.delete(rateLimits).where(sql`${rateLimits.windowStart} < now() - interval '1 day'`);
  }
  return row.count <= limit.max;
}

/** Forget the counter (e.g. after a successful login). */
export async function clear(limit: Limit, subject: string) {
  await db.delete(rateLimits).where(eq(rateLimits.key, keyFor(limit, subject)));
}

/** First address in X-Forwarded-For (set by Vercel), else "unknown". */
export function clientIp(forwardedFor: string | null | undefined) {
  return forwardedFor?.split(",")[0]?.trim() || "unknown";
}
