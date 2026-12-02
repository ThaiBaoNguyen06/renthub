import { describe, expect, it } from "vitest";
import { listingSchema, rentalTermsSchema } from "@/validators/listing";

// What the agent form sends when nothing in "Điều kiện thuê" / "Tiện ích" is filled in.
const empty = { depositMonths: "", minLeaseMonths: "", furnishing: "", availableFrom: "" };

describe("rental terms validator", () => {
  it("treats blank fields as not set", () => {
    expect(rentalTermsSchema.parse(empty)).toEqual({
      depositMonths: null, minLeaseMonths: null, furnishing: null, availableFrom: null, amenities: [],
    });
  });

  it("accepts values at the edges of each range", () => {
    expect(rentalTermsSchema.parse({ ...empty, depositMonths: "0", minLeaseMonths: "1" }))
      .toMatchObject({ depositMonths: 0, minLeaseMonths: 1 });
    expect(rentalTermsSchema.parse({ ...empty, depositMonths: "12", minLeaseMonths: "60" }))
      .toMatchObject({ depositMonths: 12, minLeaseMonths: 60 });
  });

  it("rejects values outside the ranges or not whole numbers", () => {
    for (const bad of [{ depositMonths: "13" }, { depositMonths: "-1" }, { depositMonths: "1.5" },
      { minLeaseMonths: "0" }, { minLeaseMonths: "61" }, { minLeaseMonths: "abc" }]) {
      expect(rentalTermsSchema.safeParse({ ...empty, ...bad }).success).toBe(false);
    }
  });

  it("accepts only the known furnishing values", () => {
    expect(rentalTermsSchema.parse({ ...empty, furnishing: "basic" }).furnishing).toBe("basic");
    expect(rentalTermsSchema.safeParse({ ...empty, furnishing: "luxury" }).success).toBe(false);
  });

  it("accepts a real YYYY-MM-DD date only", () => {
    expect(rentalTermsSchema.parse({ ...empty, availableFrom: "2027-01-01" }).availableFrom).toBe("2027-01-01");
    for (const bad of ["01/01/2027", "2027-02-30", "tomorrow"]) {
      expect(rentalTermsSchema.safeParse({ ...empty, availableFrom: bad }).success).toBe(false);
    }
  });

  it("reads one ticked box (a string) or several (an array)", () => {
    expect(rentalTermsSchema.parse({ ...empty, amenities: "wifi" }).amenities).toEqual(["wifi"]);
    expect(rentalTermsSchema.parse({ ...empty, amenities: ["wifi", "balcony"] }).amenities).toEqual(["wifi", "balcony"]);
  });

  it("removes duplicate amenities", () => {
    expect(rentalTermsSchema.parse({ ...empty, amenities: ["wifi", "parking", "wifi"] }).amenities)
      .toEqual(["wifi", "parking"]);
  });

  it("rejects an unknown amenity", () => {
    expect(rentalTermsSchema.safeParse({ ...empty, amenities: ["wifi", "swimming_pool"] }).success).toBe(false);
  });

  it("is part of the agent listing form and stays optional", () => {
    const form = {
      propertyType: "apartment", wardId: "1", title: "Căn hộ 2PN Phú Mỹ Hưng", street: "",
      monthlyPrice: "15.000.000", areaSqm: "", bedrooms: "", bathrooms: "", description: "", ...empty,
    };
    expect(listingSchema.parse(form)).toMatchObject({ depositMonths: null, amenities: [] });
    expect(listingSchema.parse({ ...form, depositMonths: "2", amenities: ["fridge"] }))
      .toMatchObject({ depositMonths: 2, amenities: ["fridge"] });
  });
});
