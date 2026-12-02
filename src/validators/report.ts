import { z } from "zod";
import { REPORT_ACTIONS, REPORT_REASONS } from "@/domain/report";

/** What a Client types. reporter_id, listing_id and status are set by the server. */
export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS, "Vui lòng chọn lý do"),
  // Count characters like Postgres char_length does (an emoji is one), so the DB CHECK always agrees.
  message: z.string().trim()
    .refine((v) => [...v].length >= 10, "Mô tả cần ít nhất 10 ký tự")
    .refine((v) => [...v].length <= 1000, "Mô tả tối đa 1000 ký tự"),
});

export type ReportInput = z.infer<typeof reportSchema>;

export const reportIdSchema = z.uuid();
export const reportActionSchema = z.enum(REPORT_ACTIONS);
