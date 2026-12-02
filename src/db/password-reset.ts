import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { passwordResets } from "./schema";

// Shared by the app (password-service.ts) and scripts/reset-link.ts, so no "server-only" here.

export const RESET_LINK_MINUTES = 60;

/** Only this hash is stored: a leaked table gives nobody a working link. */
export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Links that still work: not used, not expired, not cancelled. */
export const usableReset = () => and(isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, sql`now()`));

export function cancelResets(db: Pick<PostgresJsDatabase, "update">, userId: string) {
  return db.update(passwordResets).set({ expiresAt: sql`now()` })
    .where(and(eq(passwordResets.userId, userId), usableReset()));
}

/** Creates a link token for the user and cancels earlier ones. Returns the token: the only time it is visible. */
export async function issueResetToken<T extends Record<string, unknown>>(
  db: Pick<PostgresJsDatabase<T>, "transaction">, userId: string, createdBy: string | null,
) {
  const token = randomBytes(32).toString("base64url");
  await db.transaction(async (tx) => {
    await cancelResets(tx, userId);
    await tx.insert(passwordResets).values({
      userId, createdBy, tokenHash: hashResetToken(token),
      expiresAt: sql`now() + make_interval(mins => ${RESET_LINK_MINUTES})`,
    });
  });
  return token;
}
