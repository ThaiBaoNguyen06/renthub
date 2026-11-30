// Public search filters: parsed from the URL (?phuong=&loai=&gia=&phong=&trang=).
// Anything unknown or malformed is simply ignored, so odd URLs never break the page.
import { z } from "zod";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";

export const PROPERTY_TYPES = Object.entries(PROPERTY_TYPE_LABEL).map(([value, label]) => ({
  value: value as keyof typeof PROPERTY_TYPE_LABEL,
  label,
}));
export type PropertyType = keyof typeof PROPERTY_TYPE_LABEL;

/** Price ranges in millions VND, as used in the URL (?gia=5-10). */
export const PRICE_RANGES = [
  { value: "0-5", label: "Dưới 5 triệu", min: null, max: 5_000_000 },
  { value: "5-10", label: "5 – 10 triệu", min: 5_000_000, max: 10_000_000 },
  { value: "10-20", label: "10 – 20 triệu", min: 10_000_000, max: 20_000_000 },
  { value: "20-50", label: "20 – 50 triệu", min: 20_000_000, max: 50_000_000 },
  { value: "50-", label: "Trên 50 triệu", min: 50_000_000, max: null },
] as const;

export const BEDROOM_OPTIONS = [
  { value: "1", label: "Từ 1 phòng ngủ" },
  { value: "2", label: "Từ 2 phòng ngủ" },
  { value: "3", label: "Từ 3 phòng ngủ" },
  { value: "4", label: "Từ 4 phòng ngủ" },
] as const;

export const PAGE_SIZE = 12;

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v); // ?a=1&a=2 → first value
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(one, schema.optional().catch(undefined));

const filtersSchema = z.object({
  phuong: optional(z.string().regex(/^[a-z0-9-]{1,80}$/)),
  loai: optional(z.enum(Object.keys(PROPERTY_TYPE_LABEL) as [PropertyType, ...PropertyType[]])),
  gia: optional(z.enum(PRICE_RANGES.map((p) => p.value) as [string, ...string[]])),
  phong: optional(z.coerce.number().int().min(1).max(4)),
  trang: optional(z.coerce.number().int().min(1).max(1000)),
});

export type SearchFilters = {
  wardSlug?: string;
  type?: PropertyType;
  priceRange?: string;
  minBedrooms?: number;
  page: number;
};

export function parseSearchFilters(params: Record<string, string | string[] | undefined>): SearchFilters {
  const f = filtersSchema.parse(params);
  return { wardSlug: f.phuong, type: f.loai, priceRange: f.gia, minBedrooms: f.phong, page: f.trang ?? 1 };
}

export function priceBounds(range?: string) {
  const r = PRICE_RANGES.find((p) => p.value === range);
  return { min: r?.min ?? null, max: r?.max ?? null };
}

/** URL for a search: the ward becomes a clean path segment, the rest stays in the query string. */
export function searchHref(f: Partial<SearchFilters>): string {
  const q = new URLSearchParams();
  if (f.type) q.set("loai", f.type);
  if (f.priceRange) q.set("gia", f.priceRange);
  if (f.minBedrooms) q.set("phong", String(f.minBedrooms));
  if (f.page && f.page > 1) q.set("trang", String(f.page));
  const path = f.wardSlug ? `/thue-nha-quan-7/${f.wardSlug}` : "/thue-nha-quan-7";
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Price / bedroom / page filters make thin duplicate pages: those are noindex (architecture §6.2). */
export function isIndexable(f: SearchFilters) {
  return !f.priceRange && !f.minBedrooms && f.page === 1;
}
