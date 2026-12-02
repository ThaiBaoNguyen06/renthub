"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/action-button";
import type { ViewingAction } from "@/domain/viewing";
import { getCurrentUser, requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { bookViewing, changeViewing } from "@/services/viewing-service";
import { listingIdSchema } from "@/validators/listing";
import { bookViewingSchema, viewingIdSchema, viewingReasonSchema, viewingTimeSchema } from "@/validators/viewing";

export type ViewingFormState = {
  errors?: Partial<Record<"date" | "time" | "note" | "contactPhone", string[]>>;
  message?: string;
  values?: { date: string; time: string; note: string; contactPhone: string };
};

function read(formData: FormData) {
  const get = (name: string) => String(formData.get(name) ?? "");
  return { date: get("date"), time: get("time"), note: get("note"), contactPhone: get("contactPhone") };
}

/** Client books from the listing page or the conversation. listingId is bound on the server. */
export async function bookViewingAction(listingId: string, _prev: ViewingFormState, formData: FormData): Promise<ViewingFormState> {
  const client = await requireRole("client");
  const values = read(formData);
  const id = listingIdSchema.safeParse(listingId);
  if (!id.success) return { message: "Tin đăng không hợp lệ", values };
  const parsed = bookViewingSchema.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  try {
    await bookViewing(client, id.data, parsed.data);
  } catch (e) {
    return { message: toUserMessage(e), values };
  }
  refresh();
  return {};
}

export async function proposeViewingAction(viewingId: string, _prev: ViewingFormState, formData: FormData): Promise<ViewingFormState> {
  const agent = await requireRole("agent");
  const values = read(formData);
  const id = viewingIdSchema.safeParse(viewingId);
  if (!id.success) return { message: "Lịch hẹn không hợp lệ", values };
  const parsed = viewingTimeSchema.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  try {
    await changeViewing(agent, id.data, "propose", parsed.data);
  } catch (e) {
    return { message: toUserMessage(e), values };
  }
  refresh();
  return {};
}

/** Confirm, accept, decline, cancel. The service checks who may do what. */
export async function changeViewingAction(
  viewingId: string, action: Exclude<ViewingAction, "propose">, _prev: ActionState, formData?: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { message: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại" };
  const id = viewingIdSchema.safeParse(viewingId);
  if (!id.success || !["confirm", "accept", "decline", "cancel"].includes(action)) return { message: "Yêu cầu không hợp lệ" };

  let reason: string | undefined;
  if (formData?.has("reason")) {
    const parsed = viewingReasonSchema.safeParse(formData.get("reason"));
    if (!parsed.success) return { message: parsed.error.issues[0].message };
    reason = parsed.data;
  }
  try {
    await changeViewing(user, id.data, action, { reason });
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}
