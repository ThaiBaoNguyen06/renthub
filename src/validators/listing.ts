import { z } from "zod";
import { propertyRequestSchema } from "./property-request";

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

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
  });

export type ListingInput = z.infer<typeof listingSchema>;

/** The browser asks for an upload URL with the (already compressed) file's type and size. */
export const uploadRequestSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"], "Chỉ nhận ảnh JPG, PNG hoặc WebP"),
  size: z.number().int().positive().max(5 * 1024 * 1024, "Ảnh tối đa 5 MB"),
});

/** New photo order: every photo id of the listing, cover first. */
export const imageOrderSchema = z.array(z.uuid()).min(1).max(50);

export const listingIdSchema = z.uuid();
