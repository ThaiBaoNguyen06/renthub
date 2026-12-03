import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import type { CurrentUser } from "@/lib/auth";
import { AVATAR_MAX_BYTES } from "@/lib/avatar";
import { ValidationError } from "@/lib/errors";
import { hit, LIMITS } from "@/lib/rate-limit";
import { removeFiles, uploadFile } from "@/lib/storage";

// Profile pictures (spec §11). Everyone changes only their own: the user comes from the session.

/** Saves the new path and deletes the previous file. The row lock makes two tabs take turns. */
async function replaceAvatar(userId: string, avatarPath: string | null) {
  const previous = await db.transaction(async (tx) => {
    const [row] = await tx.select({ path: users.avatarPath }).from(users).where(eq(users.id, userId)).for("update");
    await tx.update(users).set({ avatarPath }).where(eq(users.id, userId));
    return row?.path;
  });
  if (previous) await removeFiles([previous]);
}

/** The browser sends a small square JPEG. Its claimed type is not trusted: the first bytes are. */
export async function setAvatar(actor: CurrentUser, bytes: Uint8Array) {
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg || bytes.length > AVATAR_MAX_BYTES) throw new ValidationError("Ảnh không hợp lệ, vui lòng chọn ảnh khác");
  if (!(await hit(LIMITS.avatar, actor.id))) throw new ValidationError("Bạn đã đổi ảnh quá nhiều lần, vui lòng thử lại sau một giờ");

  const path = `avatars/${randomUUID()}.jpg`; // no user id: the address is public
  await uploadFile(path, bytes, "image/jpeg");
  try {
    await replaceAvatar(actor.id, path);
  } catch (e) {
    await removeFiles([path]);
    throw e;
  }
}

export const removeAvatar = (actor: CurrentUser) => replaceAvatar(actor.id, null);
