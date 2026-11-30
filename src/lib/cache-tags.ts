// Cache tag names in one place: public queries tag their results with these,
// and agent actions invalidate them with updateTag(). Ids only, never personal data.
export const TAGS = {
  listings: "listings", // every list: home, search, ward pages, similar, sitemap
  listing: (id: string) => `listing:${id}`, // one listing's detail page
  wards: "wards",
} as const;
