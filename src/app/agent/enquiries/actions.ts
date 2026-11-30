"use server";

import { refresh } from "next/cache";
import type { ActionState } from "@/components/action-button";
import type { EnquiryAction } from "@/domain/enquiry";
import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { changeEnquiryStatus } from "@/services/enquiry-service";
import { enquiryIdSchema } from "@/validators/enquiry";

/** Bound with (enquiryId, action) on the server page; the service checks ownership and the transition. */
export async function changeEnquiryStatusAction(enquiryId: string, action: EnquiryAction): Promise<ActionState> {
  const agent = await requireRole("agent");
  const id = enquiryIdSchema.safeParse(enquiryId);
  if (!id.success || !["mark_contacted", "close"].includes(action)) throw new Error("Invalid input");
  try {
    await changeEnquiryStatus(agent, id.data, action);
  } catch (e) {
    return { message: toUserMessage(e) };
  }
  refresh();
  return {};
}
