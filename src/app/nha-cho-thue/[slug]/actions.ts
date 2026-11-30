"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { sendEnquiry } from "@/services/enquiry-service";
import { enquirySchema } from "@/validators/enquiry";
import { listingIdSchema } from "@/validators/listing";

export type EnquiryFormState = {
  errors?: Partial<Record<"message" | "contactPhone", string[]>>;
  message?: string;
  values?: { message?: string; contactPhone?: string };
};

/** listingId is bound on the server; client_id and status are never read from the form. */
export async function sendEnquiryAction(listingId: string, _prev: EnquiryFormState, formData: FormData): Promise<EnquiryFormState> {
  const client = await requireRole("client");
  const values = { message: String(formData.get("message") ?? ""), contactPhone: String(formData.get("contactPhone") ?? "") };
  const id = listingIdSchema.safeParse(listingId);
  if (!id.success) return { message: "Tin đăng không hợp lệ", values };

  const parsed = enquirySchema.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  try {
    await sendEnquiry(client, id.data, parsed.data);
  } catch (e) {
    return { message: toUserMessage(e), values };
  }
  refresh(); // the box re-renders as "đã gửi"
  return {};
}
