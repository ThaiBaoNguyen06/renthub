import { describe, expect, it } from "vitest";
import { isIndexable, parseSearchFilters, priceBounds, searchHref } from "@/lib/search-params";

describe("parseSearchFilters", () => {
  it("reads valid filters", () => {
    expect(parseSearchFilters({ phuong: "tan-hung", loai: "apartment", gia: "10-20", phong: "2", trang: "3" })).toEqual({
      wardSlug: "tan-hung", type: "apartment", priceRange: "10-20", minBedrooms: 2, page: 3,
    });
  });

  it("ignores junk instead of failing", () => {
    expect(parseSearchFilters({ phuong: "<script>", loai: "castle", gia: "1-2", phong: "99", trang: "-1" })).toEqual({
      wardSlug: undefined, type: undefined, priceRange: undefined, minBedrooms: undefined, page: 1,
    });
  });

  it("takes the first value of repeated params", () => {
    expect(parseSearchFilters({ loai: ["villa", "room"] }).type).toBe("villa");
  });
});

describe("extra filters and sort", () => {
  const query = { phong: "2", "dien-tich": "50-80", "noi-that": "full", "tien-ich": ["parking", "castle", "wifi"], "don-vao": "2026-12-15", "sap-xep": "price-asc" };

  it("reads them, drops unknown amenities and keeps a fixed order", () => {
    expect(parseSearchFilters(query)).toEqual({
      minBedrooms: 2, areaRange: "50-80", furnishing: "full", amenities: ["wifi", "parking"], availableBy: "2026-12-15", sort: "price-asc", page: 1,
    });
    expect(parseSearchFilters({ "tien-ich": "wifi" }).amenities).toEqual(["wifi"]);
  });

  it("ignores junk", () => {
    expect(parseSearchFilters({ "dien-tich": "1-2", "noi-that": "x", "tien-ich": "x", "don-vao": "2026-02-31", "sap-xep": "x" })).toEqual({ page: 1 });
  });

  it("survives a round trip through the URL and is never indexed", () => {
    expect(searchHref(parseSearchFilters(query)))
      .toBe("/thue-nha-quan-7?phong=2&dien-tich=50-80&noi-that=full&tien-ich=wifi&tien-ich=parking&don-vao=2026-12-15&sap-xep=price-asc");
    expect(isIndexable({ sort: "price-asc", page: 1 })).toBe(false);
    expect(isIndexable({ amenities: ["wifi"], page: 1 })).toBe(false);
  });
});

describe("searchHref", () => {
  it("puts the ward in the path and the rest in the query", () => {
    expect(searchHref({ wardSlug: "tan-my", type: "house", priceRange: "5-10", page: 2 }))
      .toBe("/thue-nha-quan-7/tan-my?loai=house&gia=5-10&trang=2");
  });

  it("drops page 1 and empty filters", () => {
    expect(searchHref({ page: 1 })).toBe("/thue-nha-quan-7");
  });
});

describe("isIndexable / priceBounds", () => {
  it("only ward/type pages are indexable", () => {
    expect(isIndexable({ type: "studio", page: 1 })).toBe(true);
    expect(isIndexable({ priceRange: "0-5", page: 1 })).toBe(false);
    expect(isIndexable({ minBedrooms: 2, page: 1 })).toBe(false);
    expect(isIndexable({ page: 2 })).toBe(false);
  });

  it("open-ended ranges", () => {
    expect(priceBounds("50-")).toEqual({ min: 50_000_000, max: null });
    expect(priceBounds(undefined)).toEqual({ min: null, max: null });
  });
});
