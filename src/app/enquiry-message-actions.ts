"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { sendMessage, type ChatMessage } from "@/services/enquiry-message-service";
import { enquiryIdSchema, messageBodySchema } from "@/validators/enquiry";

export type SendMessageResult = { ok: true; message: ChatMessage } | { ok: false; error: string };

/**
 * Used by both sides of a conversation; the service checks who may write in it.
 * No redirect to /login here: the visitor would lose the text they typed.
 */
export async function sendMessageAction(enquiryId: string, text: string): Promise<SendMessageResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại" };
  const id = enquiryIdSchema.safeParse(enquiryId);
  if (!id.success) return { ok: false, error: "Cuộc trò chuyện không hợp lệ" };
  const body = messageBodySchema.safeParse(text);
  if (!body.success) return { ok: false, error: body.error.issues[0].message };
  try {
    const { message, statusChanged } = await sendMessage(user, id.data, body.data);
    if (statusChanged) refresh(); // status badge and menu counts
    return { ok: true, message };
  } catch (e) {
    return { ok: false, error: toUserMessage(e) };
  }
}
