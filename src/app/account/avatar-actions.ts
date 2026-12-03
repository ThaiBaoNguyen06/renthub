"use server";

import { refresh, updateTag } from "next/cache";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { AVATAR_MAX_BYTES } from "@/lib/avatar";
import { TAGS } from "@/lib/cache-tags";
import { toUserMessage } from "@/lib/errors";
import { removeAvatar, setAvatar } from "@/services/avatar-service";

type Result = { error?: string };

function refreshAvatar(user: CurrentUser) {
  if (user.role === "agent") updateTag(TAGS.listings); // listing pages show the managing Agent
  refresh();
}

export async function setAvatarAction(form: FormData): Promise<Result> {
  const user = await requireUser();
  const file = form.get("file");
  if (!(file instanceof File) || file.size > AVATAR_MAX_BYTES) return { error: "Ảnh không hợp lệ, vui lòng chọn ảnh khác" };
  try {
    await setAvatar(user, new Uint8Array(await file.arrayBuffer()));
  } catch (e) {
    return { error: toUserMessage(e) };
  }
  refreshAvatar(user);
  return {};
}

export async function removeAvatarAction(): Promise<Result> {
  const user = await requireUser();
  await removeAvatar(user);
  refreshAvatar(user);
  return {};
}
