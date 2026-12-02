import { z } from "zod";
import { AMENITIES, COST_MAX, FURNISHINGS, WATER_UNITS } from "@/domain/listing-features";
import { propertyRequestSchema } from "./property-request";

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

/** Optional whole number in [min, max]; a blank field means "not set". Same ranges as the DB CHECKs. */
const monthsInRange = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (blankToNull(v) == null ? null : Number(v)),
    z.number(`${label} phải là số`).int(`${label} phải là số nguyên`)
      .min(min, `${label} từ ${min} đến ${max} tháng`).max(max, `${label} từ ${min} đến ${max} tháng`)
      .nullable(),
  );

/** Rental terms and amenities (spec §4): all optional, none needed to publish. */
export const rentalTermsSchema = z.object({
  depositMonths: monthsInRange(0, 12, "Tiền cọc"),
  minLeaseMonths: monthsInRange(1, 60, "Thời hạn thuê tối thiểu"),
  // Blank or missing (e.g. an older form) both mean "not set".
  furnishing: z.preprocess((v) => blankToNull(v) ?? null, z.enum(FURNISHINGS, "Nội thất không hợp lệ").nullable()),
  availableFrom: z.preprocess((v) => blankToNull(v) ?? null, z.iso.date("Ngày dọn vào không hợp lệ").nullable()),
  // A form sends one value per ticked checkbox: none → undefined, one → string, several → array.
  amenities: z.preprocess(
    (v) => (v == null ? [] : Array.isArray(v) ? v : [v]),
    z.array(z.enum(AMENITIES, "Tiện ích không hợp lệ")).transform((list) => [...new Set(list)]),
  ),
});

/** Optional amount in VND, typed as "3500" or "3.500"; blank means unknown, 0 means no extra charge. */
export const optionalVnd = (max: number, label: string) =>
  z.preprocess(
    (v) => (blankToNull(v) == null ? null : Number(String(v).replace(/[.,\s]/g, ""))),
    z.number(`${label} phải là số`).int(`${label} phải là số nguyên`).min(0, `${label} không hợp lệ`)
      .max(max, `${label} tối đa ${max.toLocaleString("vi-VN")} ₫`).nullable(),
  );

/** Running costs (spec §4): all optional. */
export const listingCostsSchema = z.object({
  electricityPrice: optionalVnd(COST_MAX.electricityPrice, "Giá điện"),
  waterPrice: optionalVnd(COST_MAX.waterPrice, "Giá nước"),
  waterUnit: z.enum(WATER_UNITS, "Cách tính nước không hợp lệ").default("m3"),
  managementFee: optionalVnd(COST_MAX.managementFee, "Phí quản lý"),
});

/**
 * What an Agent may edit on a listing. Reuses the Host form rules for shared fields.
 * No address line (only the street name is public), no status, no slug: the server sets those.
 */
export const listingSchema = propertyRequestSchema
  .pick({
    propertyType: true,
    title: true,
    description: true,
    wardId: true,
    monthlyPrice: true,
    areaSqm: true,
    bedrooms: true,
    bathrooms: true,
  })
  .extend({
    street: z.preprocess(
      blankToNull,
      z.string().trim().max(160, "Tên đường tối đa 160 ký tự")
        .refine((s) => !/^\s*\d/.test(s), "Chỉ nhập tên đường, không nhập số nhà")
        .nullable().default(null),
    ),
  })
  .extend(rentalTermsSchema.shape)
  .extend(listingCostsSchema.shape);

/** Price page: one field, same rules as the full form. */
export const listingPriceSchema = listingSchema.pick({ monthlyPrice: true });

export type ListingInput = z.infer<typeof listingSchema>;

/** The browser asks for an upload URL with the (already compressed) file's type and size. */
export const uploadRequestSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"], "Chỉ nhận ảnh JPG, PNG hoặc WebP"),
  size: z.number().int().positive().max(5 * 1024 * 1024, "Ảnh tối đa 5 MB"),
});

/** New photo order: every photo id of the listing, cover first. */
export const imageOrderSchema = z.array(z.uuid()).min(1).max(50);

export const listingIdSchema = z.uuid();
