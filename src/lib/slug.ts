// SEO slugs: "Căn hộ 2 phòng ngủ Phú Mỹ Hưng" + id → "can-ho-2-phong-ngu-phu-my-hung-a1b2c3".
// The 6-char suffix comes from the listing id, so slugs are unique without a DB lookup
// and an old URL can still be matched by its suffix after the title changes.

const MAX_TITLE_PART = 120;

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // strip Vietnamese tone marks
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_TITLE_PART)
    .replace(/-+$/g, "");
}

/** Last 6 hex chars of a uuid (without dashes). */
export function idSuffix(id: string): string {
  return id.replace(/-/g, "").slice(-6).toLowerCase();
}

export function listingSlug(title: string, id: string): string {
  const base = slugify(title);
  return base ? `${base}-${idSuffix(id)}` : `tin-dang-${idSuffix(id)}`;
}
