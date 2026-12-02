import { z } from "zod";
import { registerSchema } from "./auth";

export const userIdSchema = z.uuid();

const reason = z.string().trim().min(3, "Vui lòng ghi lý do").max(500, "Lý do tối đa 500 ký tự");

export const reasonSchema = z.object({ reason });

/** `force` = the "lock now, hand over later" box (spec §9). */
export const lockSchema = z.object({ reason, force: z.literal("on").optional() });

export const handoverSchema = z.object({ toAgentId: z.uuid("Vui lòng chọn môi giới nhận việc"), reason });

export const agentContactSchema = registerSchema.pick({ name: true, phone: true });

// Count characters like Postgres char_length does (an emoji is one), so the DB CHECK always agrees.
const longText = (max: number, message: string) => z.string().trim().refine((v) => [...v].length <= max, message);

export const reportOutcomeSchema = z.object({
  outcome: longText(1000, "Kết quả tối đa 1000 ký tự").refine((v) => v.length >= 3, "Vui lòng ghi kết quả xử lý"),
});

export const reportNoteSchema = z.object({ note: longText(2000, "Ghi chú tối đa 2000 ký tự") });
