import { z } from "zod";
import { AMENITIES, FURNISHINGS } from "@/domain/listing-features";

export const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

/** Optional whole number in [min, max]; a blank field means "not set". Same ranges as the DB CHECKs. */
const monthsInRange = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (blankToNull(v) == null ? null : Number(v)),
    z.number(`${label} phải là số`).int(`${label} phải là số nguyên`)
      .min(min, `${label} từ ${min} đến ${max} tháng`).max(max, `${label} từ ${min} đến ${max} tháng`)
      .nullable(),
  );

/** Rental terms and amenities (spec §3, §4), for the Host and the Agent form: all optional. */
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
