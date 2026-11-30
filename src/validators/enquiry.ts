import { z } from "zod";

/**
 * What a Client types. listing_id comes from the page URL (bound on the server),
 * client_id and status are set by the server: neither is part of this schema.
 */
export const enquirySchema = z.object({
  message: z.string().trim().min(10, "Lời nhắn cần ít nhất 10 ký tự").max(1000, "Lời nhắn tối đa 1000 ký tự"),
  // The Agent needs a way to call back, so the phone is required here (pre-filled from the profile).
  contactPhone: z.string().trim().regex(/^0\d{9}$/, "Số điện thoại gồm 10 số, bắt đầu bằng 0"),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;

export const enquiryIdSchema = z.uuid();
