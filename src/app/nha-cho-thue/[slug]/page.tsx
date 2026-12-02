import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { getListingAgent, getListingBySlug, getSimilarListings, popularListingSlugs } from "@/db/queries/public-listings";
import { AmenityIcon } from "@/components/amenity-icon";
import { ExpandableText } from "@/components/expandable-text";
import { AreaIcon, BathIcon, BedIcon, BuildingIcon, MapPinIcon, ShieldCheckIcon } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { ListingCard } from "@/components/listing-card";
import { ListingPhotos } from "@/components/listing-photos";
import { ListingRow, RowItem } from "@/components/listing-row";
import { SaveButton } from "@/components/save-button";
import { ShareButton } from "@/components/share-button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { formatDate, formatPriceVnd } from "@/lib/format";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";
import { formatPrice, getMessages, type Locale } from "@/lib/i18n/messages";
import { getLocale, WithLocale } from "@/lib/i18n/server";
import type { PropertyType } from "@/lib/search-params";
import { breadcrumbLd, listingLd, listingPath, truncate } from "@/lib/seo";
import { idSuffix } from "@/lib/slug";
import { CostTable } from "./cost-table";
import { EnquiryBox, LoginPrompt } from "./enquiry-box";
import { ReportLink } from "./report-link";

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
  const [similar, agent] = await Promise.all([
    getSimilarListings(listing.id, listing.wardId, listing.type),
    getListingAgent(listing.id),
  ]);
  // Structured data stays Vietnamese, like the rest of the SEO metadata.
  const crumbs = [
    { name: "Trang chủ", path: "/" },
    { name: "Quận 7", path: "/thue-nha-quan-7" },
    { name: `Phường ${ward}`, path: wardHref },
    { name: listing.title, path: listingPath(listing.slug) },
  ];

  // Rental terms and amenities (migration 0008): all optional, empty ones are hidden.
  const extra = listing;
  const amenities = listing.amenities;
  const dateLang = locale === "en" ? "en-GB" : "vi-VN";
  const code = `RH-${idSuffix(listing.id).toUpperCase()}`;
  const terms = [
    extra.minLeaseMonths != null && { label: t.detail.minLease, value: t.detail.months(extra.minLeaseMonths) },
    extra.furnishing && { label: t.detail.furnishing, value: t.detail.furnishings[extra.furnishing] },
    extra.availableFrom && { label: t.detail.availableFrom, value: await availableLabel(extra.availableFrom, dateLang, t.detail.availableNow) },
  ].filter((x): x is { label: string; value: string } => Boolean(x));

  const hasCosts = [listing.depositMonths, listing.managementFee, listing.electricityPrice, listing.waterPrice].some((x) => x != null);

  return (
    <>
      <JsonLd data={listingLd(listing)} />
      <JsonLd data={breadcrumbLd(crumbs)} />

      <nav aria-label="Breadcrumb" className="flex flex-wrap gap-x-2 text-sm text-ink-muted">
        <Link href="/" className="hover:text-ink hover:underline">{t.search.breadcrumbHome}</Link>
        <span aria-hidden>›</span>
        <Link href={wardHref} className="hover:text-ink hover:underline">{ward}</Link>
        <span aria-hidden>›</span>
        <span className="text-ink">{listing.title}</span>
      </nav>

      {/* Title row */}
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{listing.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-ink-muted">
            <MapPinIcon />
            <span>{t.detail.address(listing.street, ward)}</span>
            <span aria-hidden className="text-slate-300">·</span>
            <span>{t.detail.code} {code}</span>
          </p>
        </div>
        <div className="-mr-2 flex items-center gap-1">
          <ShareButton title={listing.title} locale={locale} />
          <SaveButton listingId={listing.id} title={listing.title} variant="plain" locale={locale} />
        </div>
      </div>

      <div className="mt-5">
        <ListingPhotos images={listing.images} alt={t.card.alt(listing.title, ward)} locale={locale} />
      </div>

      {/* Information on the left, price + contact card on the right (stacked on phones) */}
      <div className="mt-8 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-16">
        <div className="min-w-0 flex-1">
          <Section first>
            <p className="text-sm font-semibold text-brand">{type} · {ward}</p>
            <h2 className="mt-1 text-xl font-semibold">{t.detail.summary(type, listing.bedrooms, listing.areaSqm)}</h2>
            <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {listing.bedrooms != null && <Fact icon={<BedIcon className="h-5 w-5" />} label={t.detail.bedrooms} value={listing.bedrooms} />}
              {listing.bathrooms != null && <Fact icon={<BathIcon className="h-5 w-5" />} label={t.detail.bathrooms} value={listing.bathrooms} />}
              {listing.areaSqm != null && <Fact icon={<AreaIcon className="h-5 w-5" />} label={t.detail.area} value={`${listing.areaSqm} m²`} />}
              <Fact icon={<BuildingIcon className="h-5 w-5" />} label={t.detail.type} value={type} />
            </dl>
          </Section>

          <Section>
            <div className="flex items-start gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <ShieldCheckIcon className="h-6 w-6" />
              </span>
              <div>
                <p className="font-semibold">{t.detail.verifiedTitle}</p>
                <p className="mt-1 text-[15px] text-ink-muted">{t.detail.verifiedText}</p>
              </div>
            </div>
          </Section>

          {listing.description && (
            <Section title={t.detail.description}>
              <ExpandableText text={listing.description} more={t.detail.readMore} less={t.detail.readLess} />
            </Section>
          )}

          {hasCosts && (
            <Section title={t.detail.costs.title}>
              <CostTable listing={listing} locale={locale} />
            </Section>
          )}

          {terms.length > 0 && (
            <Section title={t.detail.termsTitle}>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                {terms.map((x) => (
                  <div key={x.label}>
                    <dt className="text-sm text-ink-muted">{x.label}</dt>
                    <dd className="mt-0.5 font-semibold">{x.value}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}

          {amenities.length > 0 && (
            <Section title={t.detail.amenitiesTitle}>
              <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {amenities.map((a) => (
                  <li key={a} className="flex items-center gap-3 text-[15px]">
                    <AmenityIcon name={a} className="h-5 w-5 text-ink-muted" />
                    {t.detail.amenities[a]}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title={t.detail.locationTitle}>
            <p className="flex items-start gap-2 text-[15px] text-ink-muted">
              <MapPinIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              {t.detail.locationText(listing.street, ward)}
            </p>
          </Section>

          <Section title={t.detail.infoTitle} last>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              <div>
                <dt className="text-sm text-ink-muted">{t.detail.code}</dt>
                <dd className="mt-0.5 font-semibold">{code}</dd>
              </div>
              {listing.publishedAt && (
                <div>
                  <dt className="text-sm text-ink-muted">{t.detail.publishedOn}</dt>
                  <dd className="mt-0.5 font-semibold">{formatDate(new Date(listing.publishedAt), dateLang)}</dd>
                </div>
              )}
              <div>
                <dt className="text-sm text-ink-muted">{t.detail.updatedOn}</dt>
                <dd className="mt-0.5 font-semibold">{formatDate(new Date(listing.updatedAt), dateLang)}</dd>
              </div>
            </dl>
            <Suspense fallback={null}>
              <ReportLink slug={listing.slug} label={t.detail.report} />
            </Suspense>
          </Section>
        </div>

        <aside className="w-full lg:sticky lg:top-24 lg:w-[380px] lg:shrink-0">
          <div className="rounded-2xl border border-line p-6 shadow-pill">
            <p>
              <span className="text-3xl font-bold">{formatPrice(listing.monthlyPrice, locale)}</span>
              <span className="text-ink-muted"> {t.price.perMonth}</span>
            </p>
            {/* Per-visitor part (session): streams in; guests and the first paint see the login prompt. */}
            <Suspense fallback={<LoginPrompt slug={listing.slug} locale={locale} />}>
              <EnquiryBox listingId={listing.id} slug={listing.slug} locale={locale} />
            </Suspense>
          </div>
          {agent && (
            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line p-5">
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-soft text-lg font-bold text-brand">
                {/* Vietnamese given names come last */}
                {agent.name.trim().split(/\s+/).at(-1)?.[0]?.toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-sm text-ink-muted">{t.detail.agentRole}</p>
                <p className="font-semibold wrap-anywhere">{agent.name}</p>
                <p className="text-sm text-ink-muted">{t.detail.agentListings(agent.listingCount)}</p>
              </div>
            </div>
          )}
        </aside>
      </div>

      <SimilarRow listings={similar} ward={ward} href={wardHref} locale={locale} />
    </>
  );
}

/** Cached: the current time cannot be read while the page is prerendered or prefetched. */
async function availableLabel(date: string | null, lang: "vi-VN" | "en-GB", now: string) {
  "use cache";
  cacheLife("hours");
  if (!date) return now;
  const d = new Date(`${date}T00:00:00+07:00`);
  return d.getTime() <= Date.now() ? now : formatDate(d, lang);
}

function Section({ title, first, last, children }: { title?: string; first?: boolean; last?: boolean; children: React.ReactNode }) {
  return (
    <section className={`${first ? "pb-7" : "py-7"} ${last ? "" : "border-b border-line"}`}>
      {title && <h2 className="mb-3 text-xl font-semibold">{title}</h2>}
      {children}
    </section>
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

function Fact({ label, value, icon }: { label: string; value: string | number; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line p-3.5">
      <span className="text-ink-muted">{icon}</span>
      <dt className="mt-2 text-sm text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold">{value}</dd>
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
