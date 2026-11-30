// SEO helpers for public pages (architecture §6.3–6.4): absolute URLs and JSON-LD objects.
// Only public listing fields go in here: never the street number, host or notes.
import type { PublicListingCard, PublicListingDetail } from "@/db/queries/public-listings";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";

/** NEXTAUTH_URL is already the site's public origin in every environment. */
export const SITE_URL = (process.env.NEXTAUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "RentHub";

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString();
export const listingPath = (slug: string) => `/nha-cho-thue/${slug}`;

/** Cuts text to `max` characters on a word boundary (meta descriptions ≤ 155). */
export function truncate(text: string, max = 155) {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, flat.lastIndexOf(" ", max - 1)).replace(/[,.;:]$/, "")}…`;
}

export const organizationLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  areaServed: "Quận 7, TP. Hồ Chí Minh",
};

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}

export function itemListLd(items: PublicListingCard[], offset = 0) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: items.map((l, i) => ({
      "@type": "ListItem",
      position: offset + i + 1,
      url: absoluteUrl(listingPath(l.slug)),
      name: l.title,
    })),
  };
}

export function listingLd(l: PublicListingDetail) {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: l.title,
    url: absoluteUrl(listingPath(l.slug)),
    description: l.description ?? undefined,
    image: l.images,
    datePosted: l.publishedAt?.toISOString(),
    dateModified: l.updatedAt.toISOString(),
    offers: {
      "@type": "Offer",
      price: l.monthlyPrice,
      priceCurrency: "VND",
      businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: l.monthlyPrice,
        priceCurrency: "VND",
        unitCode: "MON",
      },
    },
    about: {
      "@type": "Accommodation",
      name: PROPERTY_TYPE_LABEL[l.type],
      floorSize: l.areaSqm != null ? { "@type": "QuantitativeValue", value: l.areaSqm, unitCode: "MTK" } : undefined,
      numberOfBedrooms: l.bedrooms ?? undefined,
      numberOfBathroomsTotal: l.bathrooms ?? undefined,
      address: {
        "@type": "PostalAddress",
        streetAddress: l.street ?? undefined, // street name only, no house number
        addressLocality: `Phường ${l.wardName}`,
        addressRegion: "TP. Hồ Chí Minh",
        addressCountry: "VN",
      },
    },
  };
}
