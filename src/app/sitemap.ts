import type { MetadataRoute } from "next";
import { countByWard, getWards, sitemapListings } from "@/db/queries/public-listings";
import { absoluteUrl, listingPath } from "@/lib/seo";

// Architecture §6.6: home, district page, wards that have listings, every published listing.
// Archived and draft listings are never listed. Data comes from cached queries (tag "listings").
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [wards, counts, listings] = await Promise.all([getWards(), countByWard(), sitemapListings()]);

  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/thue-nha-quan-7"), changeFrequency: "daily", priority: 0.9 },
    ...wards
      .filter((w) => (counts.get(w.id) ?? 0) > 0)
      .map((w) => ({ url: absoluteUrl(`/thue-nha-quan-7/${w.slug}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...listings.map((l) => ({ url: absoluteUrl(listingPath(l.slug)), lastModified: l.updatedAt, priority: 0.7 })),
  ];
}
