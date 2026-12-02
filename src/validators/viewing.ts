import { z } from "zod";
import { VIEWING_TIMES } from "@/domain/viewing";
import { enquirySchema } from "./enquiry";

export const viewingIdSchema = z.uuid();

/** Day + time picked in the form. Whether it is still bookable is checked in the service. */
export const viewingTimeSchema = z.object({
  date: z.iso.date("Vui lòng chọn ngày"),
  time: z.enum(VIEWING_TIMES as [string, ...string[]], "Vui lòng chọn giờ"),
});

export const bookViewingSchema = viewingTimeSchema.extend({
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").default(""),
  // Empty when the Client already has an open enquiry: that one has the phone. The service checks.
  contactPhone: z.literal("").or(enquirySchema.shape.contactPhone),
});
export type BookViewingInput = z.infer<typeof bookViewingSchema>;

export const viewingReasonSchema = z.string().trim().min(5, "Lý do cần ít nhất 5 ký tự").max(500, "Lý do tối đa 500 ký tự");
