import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { getListingBySlug, getSimilarListings, popularListingSlugs } from "@/db/queries/public-listings";
import { DetailGallery } from "@/components/detail-gallery";
import { AreaIcon, BedIcon } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { ListingCard } from "@/components/listing-card";
import { ListingRow, RowItem } from "@/components/listing-row";
import { SaveButton } from "@/components/save-button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import type { RentalTerms } from "@/domain/listing-features";
import { formatPriceVnd } from "@/lib/format";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";
import { formatPrice, getMessages, type Locale } from "@/lib/i18n/messages";
import { getLocale, WithLocale } from "@/lib/i18n/server";
import type { PropertyType } from "@/lib/search-params";
import { breadcrumbLd, listingLd, listingPath, truncate } from "@/lib/seo";
import { EnquiryBox, LoginPrompt } from "./enquiry-box";

// Listing detail (architecture §6.1, §6.5):
//   published → 200, indexable · old slug → 301 to the current one
//   archived  → "đã gỡ" page, noindex, similar listings · draft / unknown → 404
type Props = PageProps<"/nha-cho-thue/[slug]">;

/** Newest listings are prerendered at build; others render on first visit and are then cached. */
export async function generateStaticParams() {
  const slugs = await popularListingSlugs();
  // Cache Components needs at least one param; this placeholder simply renders the 404 page.
  return slugs.length ? slugs.map((slug) => ({ slug })) : [{ slug: "chua-co-tin-000000" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getListingBySlug((await params).slug);
  if (found.kind === "archived") return { title: "Tin đăng đã được gỡ", robots: { index: false, follow: true } };
  if (found.kind !== "published") return { title: "Không tìm thấy tin đăng", robots: { index: false } };

  const l = found.listing;
  const type = PROPERTY_TYPE_LABEL[l.type];
  const facts = [
    l.areaSqm != null && `${l.areaSqm} m²`,
    l.bedrooms != null && `${l.bedrooms} phòng ngủ`,
    `${formatPriceVnd(l.monthlyPrice)}/tháng`,
  ].filter(Boolean).join(", ");
  const description = truncate(`${type} cho thuê phường ${l.wardName}, Quận 7: ${facts}. ${l.description ?? ""}`);

  return {
    title: `${l.title} – ${formatPriceVnd(l.monthlyPrice)}/tháng`,
    description,
    alternates: { canonical: listingPath(l.slug) },
    openGraph: {
      type: "website",
      title: l.title,
      description,
      url: listingPath(l.slug),
      siteName: "RentHub",
      locale: "vi_VN",
      images: l.images.slice(0, 1),
    },
    twitter: { card: "summary_large_image", title: l.title, description, images: l.images.slice(0, 1) },
  };
}

export default function ListingPage({ params }: Props) {
  return (
    <>
      <WithLocale>{(locale) => <SiteHeader compact locale={locale} />}</WithLocale>
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10">
        <Suspense fallback={<DetailSkeleton />}>
          <ListingDetail params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function ListingDetail({ params }: Pick<Props, "params">) {
  const found = await getListingBySlug((await params).slug);
  if (found.kind === "missing") notFound();
  if (found.kind === "moved") permanentRedirect(listingPath(found.slug));
  const locale = await getLocale();
  if (found.kind === "archived") return <ArchivedListing {...found} locale={locale} />;

  const t = getMessages(locale);
  const listing = found.listing;
  const type = t.types[listing.type];
  const ward = listing.wardName;
  const wardHref = `/thue-nha-quan-7/${listing.wardSlug}`;
  const similar = await getSimilarListings(listing.id, listing.wardId, listing.type);
  // Structured data stays Vietnamese, like the rest of the SEO metadata.
  const crumbs = [
    { name: "Trang chủ", path: "/" },
    { name: "Quận 7", path: "/thue-nha-quan-7" },
    { name: `Phường ${ward}`, path: wardHref },
    { name: listing.title, path: listingPath(listing.slug) },
  ];

  return (
    <>
      <JsonLd data={listingLd(listing)} />
      <JsonLd data={breadcrumbLd(crumbs)} />

      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-ink-muted">
        <Link href="/" className="hover:text-ink hover:underline">{t.search.breadcrumbHome}</Link>
        <span className="mx-2">›</span>
        <Link href={wardHref} className="hover:text-ink hover:underline">{ward}</Link>
        <span className="mx-2">›</span>
        <span className="text-ink">{listing.title}</span>
      </nav>

      {/* Photos on one side, information on the other (stacked on phones) */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
        <DetailGallery images={listing.images} alt={t.card.alt(listing.title, ward)} locale={locale} />

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-brand">{type} · {ward}</p>
              <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{listing.title}</h1>
              <p className="mt-2 text-ink-muted">{t.detail.address(listing.street, ward)}</p>
            </div>
            <div className="-mr-2 -mt-2 shrink-0">
              <SaveButton listingId={listing.id} title={listing.title} variant="plain" locale={locale} />
            </div>
          </div>

          <p className="mt-5 text-ink">
            <span className="text-3xl font-bold">{formatPrice(listing.monthlyPrice, locale)}</span>
            <span className="text-ink-muted"> {t.price.perMonth}</span>
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {listing.bedrooms != null && <Fact icon={<BedIcon />} label={t.detail.bedrooms} value={listing.bedrooms} />}
            {listing.bathrooms != null && <Fact label={t.detail.bathrooms} value={listing.bathrooms} />}
            {listing.areaSqm != null && <Fact icon={<AreaIcon />} label={t.detail.area} value={`${listing.areaSqm} m²`} />}
            <Fact label={t.detail.type} value={type} />
          </dl>

          <RentalTermsSection listing={listing} locale={locale} />

          {listing.description && (
            <section className="mt-6">
              <h2 className="font-semibold">{t.detail.description}</h2>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink-muted">{listing.description}</p>
            </section>
          )}

          {/* Per-visitor part (session): streams in; guests and the first paint see the login prompt. */}
          <Suspense fallback={<LoginPrompt slug={listing.slug} locale={locale} />}>
            <EnquiryBox listingId={listing.id} slug={listing.slug} locale={locale} />
          </Suspense>
        </div>
      </div>

      <SimilarRow listings={similar} ward={ward} href={wardHref} locale={locale} />
    </>
  );
}

/**
 * Archived listing: the App Router cannot send a custom status (410) from a page, so this is
 * a normal page marked noindex (see generateMetadata) and left out of the sitemap. Visitors
 * still get somewhere useful: similar listings in the same ward.
 */
async function ArchivedListing({ id, title, wardId, wardName, wardSlug, type, locale }: {
  id: string; title: string; wardId: number; wardName: string; wardSlug: string; type: PropertyType; locale: Locale;
}) {
  const t = getMessages(locale).detail;
  const similar = await getSimilarListings(id, wardId, type);
  const wardHref = `/thue-nha-quan-7/${wardSlug}`;
  return (
    <>
      <div className="mx-auto max-w-xl py-12 text-center">
        <h1 className="text-2xl font-semibold">{t.archivedTitle}</h1>
        <p className="mt-2 text-ink-muted">{t.archivedText(title, wardName)}</p>
        <Link href={wardHref} className="mt-6 inline-block rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover">
          {t.archivedCta(wardName)}
        </Link>
      </div>
      <SimilarRow listings={similar} ward={wardName} href={wardHref} locale={locale} />
    </>
  );
}

function SimilarRow({ listings, ward, href, locale }: {
  listings: Awaited<ReturnType<typeof getSimilarListings>>; ward: string; href: string; locale: Locale;
}) {
  if (listings.length === 0) return null;
  return (
    <div className="mt-12">
      <ListingRow title={getMessages(locale).detail.similar(ward)} href={href} locale={locale}>
        {listings.map((l) => (
          <RowItem key={l.id}>
            <ListingCard listing={l} locale={locale} />
          </RowItem>
        ))}
      </ListingRow>
    </div>
  );
}

/** Rental terms + amenities (spec §4). All optional: empty parts are hidden, and so is the whole section. */
function RentalTermsSection({ listing, locale }: { listing: RentalTerms; locale: Locale }) {
  const t = getMessages(locale).detail;
  const today = new Date().toISOString().slice(0, 10);
  const terms = [
    listing.depositMonths != null &&
      { label: t.deposit, value: listing.depositMonths === 0 ? t.noDeposit : t.months(listing.depositMonths) },
    listing.minLeaseMonths != null && { label: t.minLease, value: t.months(listing.minLeaseMonths) },
    listing.furnishing && { label: t.furnishing, value: t.furnishings[listing.furnishing] },
    listing.availableFrom && {
      label: t.availableFrom,
      value: listing.availableFrom <= today
        ? t.availableNow
        : new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", { dateStyle: "medium", timeZone: "UTC" })
          .format(new Date(listing.availableFrom)),
    },
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  if (terms.length === 0 && listing.amenities.length === 0) return null;
  return (
    <>
      {terms.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">{t.terms}</h2>
          <dl className="mt-2 grid grid-cols-2 gap-3">
            {terms.map((x) => <Fact key={x.label} label={x.label} value={x.value} />)}
          </dl>
        </section>
      )}
      {listing.amenities.length > 0 && (
        <section className="mt-6">
          <h2 className="font-semibold">{t.amenitiesTitle}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {listing.amenities.map((a) => (
              <li key={a} className="rounded-full border border-line px-3 py-1 text-sm">{t.amenities[a]}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Fact({ label, value, icon }: { label: string; value: string | number; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <dt className="flex items-center gap-1.5 text-xs text-ink-muted">{icon}{label}</dt>
      <dd className="mt-1 font-semibold">{value}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid animate-pulse gap-8 lg:grid-cols-[7fr_5fr] lg:gap-12">
      <div className="aspect-[4/3] rounded-3xl bg-slate-100" />
      <div className="space-y-4">
        <div className="h-8 w-3/4 rounded bg-slate-100" />
        <div className="h-6 w-1/2 rounded bg-slate-100" />
        <div className="h-24 rounded bg-slate-100" />
      </div>
    </div>
  );
}
