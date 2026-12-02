import "server-only";
import bcrypt from "bcryptjs";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { cancelResets, hashResetToken, issueResetToken, usableReset } from "@/db/password-reset";
import { passwordResets, users } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { clear, hit, LIMITS } from "@/lib/rate-limit";

// Forgotten and changed passwords (spec §8). Every new password raises users.session_version,
// which getCurrentUser() compares with the login token: all earlier logins end.

const BCRYPT_COST = 12; // same as user-service.ts

const newPassword = (passwordHash: string) => ({ passwordHash, sessionVersion: sql`${users.sessionVersion} + 1` });

// ---------- Admin ----------

function assertAdmin(actor: CurrentUser) {
  if (actor.role !== "admin") throw new ForbiddenError();
}

/** Who owns this email, so the admin can check it is the person asking. */
export async function findAccountForReset(actor: CurrentUser, email: string) {
  assertAdmin(actor);
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, role: users.role, isActive: users.isActive })
    .from(users).where(eq(users.email, email)).limit(1);
  if (!user) throw new NotFoundError("Không có tài khoản nào dùng email này");
  if (user.role === "admin") throw new ValidationError("Tài khoản quản trị chỉ đặt lại được bằng lệnh trên máy chủ");
  if (!user.isActive) throw new ValidationError("Tài khoản này đang bị khóa");
  return { name: user.name, email: user.email, phone: user.phone, role: user.role, id: user.id };
}

/** Returns the token for the link. Same checks as the lookup: the browser could call this one directly. */
export async function createResetLink(actor: CurrentUser, email: string) {
  const user = await findAccountForReset(actor, email);
  return issueResetToken(db, user.id, actor.id);
}

// ---------- The person with the link ----------

/** The account a link belongs to, or null when the link no longer works. Does not use the link up. */
export async function getResetAccount(token: string) {
  const [row] = await db.select({ email: users.email }).from(passwordResets)
    .innerJoin(users, eq(users.id, passwordResets.userId))
    .where(and(eq(passwordResets.tokenHash, hashResetToken(token)), usableReset(), eq(users.isActive, true))).limit(1);
  return row ?? null;
}

export async function resetPassword(token: string, password: string, ip: string): Promise<"ok" | "invalid" | "rate_limited"> {
  if (!(await hit(LIMITS.passwordResetIp, ip))) return "rate_limited";
  if (!(await getResetAccount(token))) return "invalid"; // before the slow hash
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const user = await db.transaction(async (tx) => {
    // Conditional update: of two submits of the same link, only one gets a row.
    const [link] = await tx.update(passwordResets).set({ usedAt: sql`now()` })
      .where(and(eq(passwordResets.tokenHash, hashResetToken(token)), usableReset()))
      .returning({ userId: passwordResets.userId });
    if (!link) return null;
    const [updated] = await tx.update(users).set(newPassword(passwordHash))
      .where(and(eq(users.id, link.userId), eq(users.isActive, true))).returning({ email: users.email });
    return updated ?? null;
  });
  if (!user) return "invalid";
  await clear(LIMITS.loginEmail, user.email); // failed guesses before the reset must not lock them out now
  return "ok";
}

// ---------- Logged-in user ----------

export async function changePassword(actor: CurrentUser, current: string, next: string) {
  if (!(await hit(LIMITS.passwordChange, actor.id))) {
    throw new ValidationError("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút.");
  }
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, actor.id)).limit(1);
  if (!user || !(await bcrypt.compare(current, user.passwordHash))) throw new ValidationError("Mật khẩu hiện tại không đúng");
  if (current === next) throw new ValidationError("Mật khẩu mới phải khác mật khẩu hiện tại");
  const passwordHash = await bcrypt.hash(next, BCRYPT_COST);

  await db.transaction(async (tx) => {
    // The old hash in the condition: a reset that finished in the meantime is not overwritten.
    const updated = await tx.update(users).set(newPassword(passwordHash))
      .where(and(eq(users.id, actor.id), eq(users.passwordHash, user.passwordHash))).returning({ id: users.id });
    if (updated.length === 0) throw new ValidationError("Mật khẩu vừa được thay đổi ở nơi khác, vui lòng đăng nhập lại");
    await cancelResets(tx, actor.id);
  });
  await clear(LIMITS.passwordChange, actor.id);
}
