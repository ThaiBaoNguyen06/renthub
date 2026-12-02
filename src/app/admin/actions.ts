"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { TAGS } from "@/lib/cache-tags";
import { toUserMessage } from "@/lib/errors";
import { createAgent, createResetLink, handOverWork, lockAccount, unlockAccount, updateAgentContact } from "@/services/admin-service";
import { agentContactSchema, handoverSchema, lockSchema, reasonSchema, userIdSchema } from "@/validators/admin";
import { createAgentSchema } from "@/validators/auth";
import type { AdminState } from "./_components/admin-form";
import { runAdmin } from "./_components/run";

export type CreateAgentState = {
  errors?: Partial<Record<string, string[]>>;
  success?: string;
};

export async function createAgentAction(_prev: CreateAgentState, formData: FormData): Promise<CreateAgentState> {
  // A Server Action is a public endpoint: check the role here too, not only on the page.
  const admin = await requireRole("admin");
  const parsed = createAgentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const result = await createAgent(admin, parsed.data);
  if (!result.ok) return { errors: { email: ["Email này đã được sử dụng"] } };
  refresh(); // re-render the page so the new agent shows in the list
  return { success: `Đã tạo tài khoản cho ${parsed.data.name}.` };
}

// Public listing pages show the managing Agent's name and hide locked Agents:
// TAGS.listings refreshes them after every change below.

export async function updateAgentAction(userId: string, _prev: AdminState, formData: FormData) {
  return runAdmin(agentContactSchema, formData, async (admin, input) => {
    await updateAgentContact(admin, userIdSchema.parse(userId), input);
    updateTag(TAGS.listings);
    return "Đã lưu";
  });
}

export async function lockAccountAction(userId: string, _prev: AdminState, formData: FormData) {
  return runAdmin(lockSchema, formData, async (admin, input) => {
    await lockAccount(admin, userIdSchema.parse(userId), input.reason, input.force === "on");
    updateTag(TAGS.listings);
    return "Đã khóa tài khoản";
  });
}

export async function unlockAccountAction(userId: string, _prev: AdminState, formData: FormData) {
  return runAdmin(reasonSchema, formData, async (admin, input) => {
    await unlockAccount(admin, userIdSchema.parse(userId), input.reason);
    updateTag(TAGS.listings);
    return "Đã mở khóa tài khoản";
  });
}

export async function handOverAction(fromId: string, _prev: AdminState, formData: FormData) {
  return runAdmin(handoverSchema, formData, async (admin, input) => {
    const { moved, clashes } = await handOverWork(admin, userIdSchema.parse(fromId), input.toAgentId, input.reason);
    updateTag(TAGS.listings);
    return `Đã bàn giao ${moved} căn.${clashes > 0 ? ` Có ${clashes} lịch hẹn trùng giờ với lịch của môi giới mới, hãy báo họ dời lại.` : ""}`;
  });
}

/** Only the path: the page adds the address the admin is using. */
export async function createResetLinkAction(userId: string): Promise<{ path?: string; error?: string }> {
  const admin = await requireRole("admin");
  const id = userIdSchema.safeParse(userId);
  if (!id.success) return { error: "Không tìm thấy tài khoản" };
  try {
    return { path: `/reset-password/${await createResetLink(admin, id.data)}` };
  } catch (e) {
    return { error: toUserMessage(e) };
  }
}
