// Rental terms and amenities of a Listing (spec §4, added 2026-12-02).
// Shared contract between the database (listings columns) and the public detail page.
// Keep the keys stable: they are stored in the DB and translated in src/lib/i18n/messages.ts.

export const AMENITIES = [
  "wifi",
  "air_conditioning",
  "washing_machine",
  "fridge",
  "kitchen",
  "water_heater",
  "balcony",
  "elevator",
  "parking",
  "security",
  "pets_allowed",
] as const;
export type Amenity = (typeof AMENITIES)[number];

export const FURNISHINGS = ["full", "basic", "none"] as const;
export type Furnishing = (typeof FURNISHINGS)[number];

/** All optional: older listings have none of them, and the page hides empty sections. */
export type RentalTerms = {
  depositMonths: number | null; // 0–12
  minLeaseMonths: number | null; // 1–60
  furnishing: Furnishing | null;
  availableFrom: string | null; // "YYYY-MM-DD"; null or a past date = available now
  amenities: Amenity[];
};
