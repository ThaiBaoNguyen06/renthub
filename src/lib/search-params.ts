// Public search filters: parsed from the URL
// (?phuong=&loai=&gia=&phong=&dien-tich=&noi-that=&tien-ich=&don-vao=&sap-xep=&trang=).
// Anything unknown or malformed is simply ignored, so odd URLs never break the page.
import { z } from "zod";
import { AMENITIES, FURNISHINGS, type Amenity, type Furnishing } from "@/domain/listing-features";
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

/** Floor area ranges in m², as used in the URL (?dien-tich=30-50). */
export const AREA_RANGES = [
  { value: "0-30", min: null, max: 30 },
  { value: "30-50", min: 30, max: 50 },
  { value: "50-80", min: 50, max: 80 },
  { value: "80-120", min: 80, max: 120 },
  { value: "120-", min: 120, max: null },
] as const;
export type AreaRange = (typeof AREA_RANGES)[number]["value"];

/** Newest first is the default and never appears in the URL. */
export const SORTS = ["price-asc", "price-desc", "area-desc"] as const;
export type Sort = (typeof SORTS)[number];

export const PAGE_SIZE = 12;

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v); // ?a=1&a=2 → first value
const optional = <T extends z.ZodType>(schema: T) => z.preprocess(one, schema.optional().catch(undefined));

/** Repeated param (?tien-ich=wifi&tien-ich=parking). Unknown values are dropped; order is fixed so equal searches share a cache entry. */
const amenityList = z.preprocess((v) => [v].flat(), z.array(z.unknown())).transform((list): Amenity[] | undefined => {
  const known = AMENITIES.filter((a) => list.includes(a));
  return known.length ? known : undefined;
});

const filtersSchema = z.object({
  phuong: optional(z.string().regex(/^[a-z0-9-]{1,80}$/)),
  loai: optional(z.enum(Object.keys(PROPERTY_TYPE_LABEL) as [PropertyType, ...PropertyType[]])),
  gia: optional(z.enum(PRICE_RANGES.map((p) => p.value) as [string, ...string[]])),
  phong: optional(z.coerce.number().int().min(1).max(4)),
  "dien-tich": optional(z.enum(AREA_RANGES.map((r) => r.value))),
  "noi-that": optional(z.enum(FURNISHINGS)),
  "tien-ich": amenityList,
  "don-vao": optional(z.iso.date()),
  "sap-xep": optional(z.enum(SORTS)),
  trang: optional(z.coerce.number().int().min(1).max(1000)),
});

export type SearchFilters = {
  wardSlug?: string;
  type?: PropertyType;
  priceRange?: string;
  minBedrooms?: number;
  areaRange?: AreaRange;
  furnishing?: Furnishing;
  /** The listing must have all of them. */
  amenities?: Amenity[];
  /** "YYYY-MM-DD": the home must be free by this day. */
  availableBy?: string;
  sort?: Sort;
  page: number;
};

export function parseSearchFilters(params: Record<string, string | string[] | undefined>): SearchFilters {
  const f = filtersSchema.parse(params);
  return {
    wardSlug: f.phuong, type: f.loai, priceRange: f.gia, minBedrooms: f.phong,
    areaRange: f["dien-tich"], furnishing: f["noi-that"], amenities: f["tien-ich"], availableBy: f["don-vao"],
    sort: f["sap-xep"], page: f.trang ?? 1,
  };
}

/** The filters behind the "Bộ lọc" button (not ward, type or price: those are in the search bar). */
export const NO_EXTRA_FILTERS = {
  minBedrooms: undefined, areaRange: undefined, furnishing: undefined, amenities: undefined, availableBy: undefined,
} satisfies Partial<SearchFilters>;

export function countExtraFilters(f: Partial<SearchFilters>) {
  return [f.minBedrooms, f.areaRange, f.furnishing, f.availableBy].filter(Boolean).length + (f.amenities?.length ?? 0);
}

export function priceBounds(range?: string) {
  const r = PRICE_RANGES.find((p) => p.value === range);
  return { min: r?.min ?? null, max: r?.max ?? null };
}

export function areaBounds(range?: string) {
  const r = AREA_RANGES.find((a) => a.value === range);
  return { min: r?.min ?? null, max: r?.max ?? null };
}

/** URL for a search: the ward becomes a clean path segment, the rest stays in the query string. */
export function searchHref(f: Partial<SearchFilters>): string {
  const q = new URLSearchParams();
  if (f.type) q.set("loai", f.type);
  if (f.priceRange) q.set("gia", f.priceRange);
  if (f.minBedrooms) q.set("phong", String(f.minBedrooms));
  if (f.areaRange) q.set("dien-tich", f.areaRange);
  if (f.furnishing) q.set("noi-that", f.furnishing);
  for (const a of f.amenities ?? []) q.append("tien-ich", a);
  if (f.availableBy) q.set("don-vao", f.availableBy);
  if (f.sort) q.set("sap-xep", f.sort);
  if (f.page && f.page > 1) q.set("trang", String(f.page));
  const path = f.wardSlug ? `/thue-nha-quan-7/${f.wardSlug}` : "/thue-nha-quan-7";
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Everything except ward and type makes thin duplicate pages: those are noindex (architecture §6.2). */
export function isIndexable(f: SearchFilters) {
  return !f.priceRange && countExtraFilters(f) === 0 && !f.sort && f.page === 1;
}
