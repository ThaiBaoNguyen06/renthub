"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { toUserMessage } from "@/lib/errors";
import { createReport } from "@/services/report-service";
import { listingIdSchema } from "@/validators/listing";
import { reportSchema } from "@/validators/report";

export type ReportFormState = {
  errors?: Partial<Record<"reason" | "message", string[]>>;
  message?: string;
  success?: boolean;
  values?: { reason: string; message: string };
};

/** listingId is bound on the server page; the service checks again that it is published. */
export async function createReportAction(listingId: string | null, _prev: ReportFormState, formData: FormData): Promise<ReportFormState> {
  const client = await requireRole("client");
  const values = { reason: String(formData.get("reason") ?? ""), message: String(formData.get("message") ?? "") };
  const id = listingIdSchema.nullable().safeParse(listingId);
  if (!id.success) return { message: "Tin đăng không hợp lệ", values };

  const parsed = reportSchema.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values };
  try {
    await createReport(client, id.data, parsed.data);
  } catch (e) {
    return { message: toUserMessage(e), values };
  }
  refresh(); // the new report shows in the list below the form
  return { success: true };
}
