import { z } from "zod";
import { OFFER_MAX_PERCENT } from "@/domain/commission";
import { blankToNull, rentalTermsSchema } from "./rental-terms";

export const PROPERTY_TYPES = ["apartment", "house", "townhouse", "villa", "studio", "room"] as const;

const optionalText = (max: number) =>
  z.preprocess(blankToNull, z.string().trim().max(max, `Tối đa ${max} ký tự`).nullable().default(null));

const optionalInt = (max: number, label: string) =>
  z.preprocess(
    (v) => (blankToNull(v) === null || v === undefined ? null : Number(v)),
    z.number(`${label} phải là số`).int(`${label} phải là số nguyên`).min(0, `${label} không hợp lệ`).max(max, `${label} quá lớn`).nullable(),
  );

/**
 * What a Host may send. host_id, assigned_agent_id and status are NOT here:
 * the server sets them, so a crafted form can't change them.
 */
export const propertyRequestSchema = z.object({
  propertyType: z.enum(PROPERTY_TYPES, "Vui lòng chọn loại nhà"),
  title: z.string().trim().min(10, "Tiêu đề cần ít nhất 10 ký tự").max(160, "Tiêu đề tối đa 160 ký tự"),
  description: optionalText(5000),
  addressLine: z.string().trim().min(5, "Vui lòng nhập số nhà và tên đường").max(255, "Địa chỉ quá dài"),
  wardId: z.coerce.number("Vui lòng chọn phường").int().positive("Vui lòng chọn phường"),
  // Accept "15.000.000" or "15,000,000" as typed in Vietnam
  monthlyPrice: z.preprocess(
    (v) => (typeof v === "string" ? Number(v.replace(/[.,\s]/g, "")) : v),
    z.number("Giá thuê phải là số").int("Giá thuê phải là số nguyên").min(500_000, "Giá thuê tối thiểu 500.000 ₫").max(1_000_000_000, "Giá thuê quá lớn"),
  ),
  areaSqm: optionalInt(100_000, "Diện tích"),
  bedrooms: optionalInt(50, "Số phòng ngủ"),
  bathrooms: optionalInt(50, "Số phòng tắm"),
  hostNotes: optionalText(2000),
  // "50" or "50%"; blank = to be discussed with the Agent
  commissionOfferPercent: z.preprocess(
    (v) => (blankToNull(v) == null ? null : Number(String(v).replace(/%\s*$/, ""))),
    z.number("Hoa hồng phải là số").int("Hoa hồng phải là số nguyên")
      .min(1, `Hoa hồng từ 1 đến ${OFFER_MAX_PERCENT}%`).max(OFFER_MAX_PERCENT, `Hoa hồng từ 1 đến ${OFFER_MAX_PERCENT}%`)
      .nullable(),
  ),
}).extend(rentalTermsSchema.shape);

export type PropertyRequestInput = z.infer<typeof propertyRequestSchema>;

/** Agent's reason for "request changes" / "reject". */
export const reasonSchema = z.object({
  reason: z.string("Vui lòng nhập lý do").trim().min(5, "Lý do cần ít nhất 5 ký tự").max(1000, "Lý do tối đa 1000 ký tự"),
});

export const agentNotesSchema = z.object({ agentNotes: optionalText(5000) });

/** Ids from the URL: anything that isn't a uuid is simply "not found". */
export const requestIdSchema = z.uuid();
