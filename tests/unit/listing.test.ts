import { describe, expect, it } from "vitest";
import { canEditListing, canEditPhotos, canTransitionListing, missingForPublish, type PublishInput } from "@/domain/listing";
import { idSuffix, listingSlug, slugify } from "@/lib/slug";
import { listingSchema } from "@/validators/listing";

const complete: PublishInput = { title: "Căn hộ 2PN Phú Mỹ Hưng", monthlyPrice: 15_000_000, wardId: 1, imageCount: 3 };

describe("listing transitions", () => {
  it("publishes a complete draft", () => {
    expect(canTransitionListing("draft", "publish", complete)).toEqual({ ok: true, to: "published" });
  });
  it("cannot publish without a photo", () => {
    expect(canTransitionListing("draft", "publish", { ...complete, imageCount: 0 }))
      .toEqual({ ok: false, error: "INCOMPLETE", missing: ["Ít nhất 1 ảnh"] });
  });
  it("lists every missing field", () => {
    expect(missingForPublish({ title: " ", monthlyPrice: 0, wardId: null, imageCount: 0 }))
      .toEqual(["Tiêu đề", "Giá thuê", "Phường", "Ít nhất 1 ảnh"]);
  });
  it("cannot publish twice or from archived", () => {
    expect(canTransitionListing("published", "publish", complete)).toEqual({ ok: false, error: "INVALID_STATUS" });
    expect(canTransitionListing("archived", "publish", complete)).toEqual({ ok: false, error: "INVALID_STATUS" });
  });
  it("archives only published listings", () => {
    expect(canTransitionListing("published", "archive")).toEqual({ ok: true, to: "archived" });
    expect(canTransitionListing("draft", "archive")).toMatchObject({ ok: false });
  });
  it("reopens archived back to draft", () => {
    expect(canTransitionListing("archived", "reopen")).toEqual({ ok: true, to: "draft" });
    expect(canTransitionListing("published", "reopen")).toMatchObject({ ok: false });
  });
  it("edits content in draft and published, photos only in draft", () => {
    expect(["draft", "published", "archived"].map((s) => canEditListing(s as "draft"))).toEqual([true, true, false]);
    expect(["draft", "published", "archived"].map((s) => canEditPhotos(s as "draft"))).toEqual([true, false, false]);
  });
});

describe("slug", () => {
  it("strips Vietnamese diacritics and đ", () => {
    expect(slugify("Căn hộ 2 phòng ngủ Phú Mỹ Hưng, Đường số 7!")).toBe("can-ho-2-phong-ngu-phu-my-hung-duong-so-7");
  });
  it("adds the id suffix", () => {
    const id = "3f1e2d4c-0000-4000-8000-00000A1B2C3D";
    expect(idSuffix(id)).toBe("1b2c3d");
    expect(listingSlug("Nhà phố Tân Phong", id)).toBe("nha-pho-tan-phong-1b2c3d");
  });
  it("falls back when the title has no letters", () => {
    expect(listingSlug("!!!", "00000000-0000-4000-8000-000000abcdef")).toBe("tin-dang-abcdef");
  });
  it("stays within the column length", () => {
    expect(listingSlug("a ".repeat(300), "00000000-0000-4000-8000-000000abcdef").length).toBeLessThanOrEqual(200);
  });
});

describe("listing input", () => {
  const base = { propertyType: "apartment", title: "Căn hộ đẹp gần Crescent Mall", wardId: "1", monthlyPrice: "15.000.000" };
  it("accepts a street name", () => {
    expect(listingSchema.parse({ ...base, street: "Nguyễn Lương Bằng" }).street).toBe("Nguyễn Lương Bằng");
  });
  it("rejects a house number in the street field", () => {
    expect(listingSchema.safeParse({ ...base, street: "12 Nguyễn Lương Bằng" }).success).toBe(false);
  });
  it("ignores fields the agent may not set", () => {
    const parsed = listingSchema.parse({ ...base, status: "published", slug: "x", addressLine: "12 ABC" });
    expect(parsed).not.toHaveProperty("status");
    expect(parsed).not.toHaveProperty("addressLine");
  });
});
