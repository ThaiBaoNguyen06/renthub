// Shared by /thue-nha-quan-7 (whole district) and /thue-nha-quan-7/[ward].
// Filters are plain links (no client JS): each one is a real, crawlable URL.
import type { Metadata } from "next";
import Link from "next/link";
import { getWards, searchListings } from "@/db/queries/public-listings";
import { JsonLd } from "@/components/json-ld";
import { XIcon } from "@/components/icons";
import { ListingCard } from "@/components/listing-card";
import { formatDate } from "@/lib/format";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import {
  countExtraFilters, isIndexable, NO_EXTRA_FILTERS, PAGE_SIZE, PRICE_RANGES, PROPERTY_TYPES, searchHref, type SearchFilters,
} from "@/lib/search-params";
import { breadcrumbLd, itemListLd } from "@/lib/seo";

type Ward = Awaited<ReturnType<typeof getWards>>[number];

/** "Cho thuê căn hộ phường Tân Hưng, Quận 7" / "Apartments for rent in Tân Hưng Ward, District 7" */
export function searchTitle(f: Pick<SearchFilters, "type">, ward?: Ward | null, locale: Locale = DEFAULT_LOCALE) {
  const t = getMessages(locale);
  return t.search.title(f.type ? t.types[f.type] : null, ward?.name ?? null);
}

export function searchMetadata(f: SearchFilters, ward?: Ward | null): Metadata {
  const title = searchTitle(f, ward);
  const place = ward ? `phường ${ward.name} (Quận 7)` : "khu Quận 7 – Tân Thuận, Phú Thuận, Tân Mỹ, Tân Hưng";
  return {
    title,
    description: `${title}: tin đăng đã được môi giới RentHub xác minh tại ${place}. Xem ảnh thật, giá thuê theo tháng và liên hệ nhanh.`,
    // Price / bedroom / page variants point to the clean page and stay out of the index (§6.2).
    alternates: { canonical: searchHref({ wardSlug: ward?.slug, type: f.type }) },
    robots: isIndexable(f) ? undefined : { index: false, follow: true },
  };
}

export async function SearchView({ filters, ward, locale = DEFAULT_LOCALE }: {
  filters: SearchFilters; ward?: Ward | null; locale?: Locale;
}) {
  const f = { ...filters, wardSlug: ward?.slug };
  const [{ items, total, pageCount }, wards] = await Promise.all([searchListings(f), getWards()]);
  const title = searchTitle(f, ward, locale);
  const m = getMessages(locale);
  const t = m.search;

  const crumbs = [
    { name: t.breadcrumbHome, path: "/" },
    { name: t.district, path: "/thue-nha-quan-7" },
    ...(ward ? [{ name: t.ward(ward.name), path: `/thue-nha-quan-7/${ward.slug}` }] : []),
  ];

  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      {items.length > 0 && <JsonLd data={itemListLd(items, (f.page - 1) * PAGE_SIZE)} />}

      <nav aria-label="Breadcrumb" className="text-sm text-ink-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          {crumbs.map((c, i) => (
            <li key={c.path} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden>›</span>}
              {i === crumbs.length - 1 ? (
                <span aria-current="page" className="text-ink">{c.name}</span>
              ) : (
                <Link href={c.path} className="hover:text-ink hover:underline">{c.name}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="text-sm text-ink-muted">{t.count(total)}</p>
      </div>

      <div className="mt-5 space-y-3">
        <ChipRow label={t.chipArea}>
          <Chip href={searchHref({ ...f, wardSlug: undefined, page: 1 })} active={!ward}>{t.wholeDistrict}</Chip>
          {wards.map((w) => (
            <Chip key={w.slug} href={searchHref({ ...f, wardSlug: w.slug, page: 1 })} active={ward?.slug === w.slug}>{w.name}</Chip>
          ))}
        </ChipRow>
        <ChipRow label={t.chipType}>
          <Chip href={searchHref({ ...f, type: undefined, page: 1 })} active={!f.type}>{t.all}</Chip>
          {PROPERTY_TYPES.map((pt) => (
            <Chip key={pt.value} href={searchHref({ ...f, type: pt.value, page: 1 })} active={f.type === pt.value}>{m.types[pt.value]}</Chip>
          ))}
        </ChipRow>
        <ChipRow label={t.chipPrice}>
          <Chip href={searchHref({ ...f, priceRange: undefined, page: 1 })} active={!f.priceRange} nofollow>{t.anyPrice}</Chip>
          {PRICE_RANGES.map((p) => (
            <Chip key={p.value} href={searchHref({ ...f, priceRange: p.value, page: 1 })} active={f.priceRange === p.value} nofollow>{m.priceRanges[p.value]}</Chip>
          ))}
        </ChipRow>
        {countExtraFilters(f) > 0 && <ActiveFilters f={f} locale={locale} />}
      </div>

      {items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-ink-muted">
            {f.page > 1 ? t.emptyPage : t.empty}
          </p>
          <Link href={searchHref({ wardSlug: ward?.slug })} className="mt-4 inline-block font-semibold text-brand hover:underline">
            {t.clear}
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((listing, i) => (
            <li key={listing.id}>
              <ListingCard listing={listing} priority={i < 4} locale={locale} />
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && <Pagination f={f} pageCount={pageCount} locale={locale} />}
    </>
  );
}

/** What is picked in the "Bộ lọc" menu; each chip removes its own filter. */
function ActiveFilters({ f, locale }: { f: SearchFilters; locale: Locale }) {
  const m = getMessages(locale);
  const t = m.search;
  const active: { label: string; without: Partial<SearchFilters> }[] = [];
  if (f.minBedrooms) active.push({ label: t.bedroomsAtLeast(f.minBedrooms), without: { minBedrooms: undefined } });
  if (f.areaRange) active.push({ label: t.areaRanges[f.areaRange], without: { areaRange: undefined } });
  if (f.furnishing) active.push({ label: `${m.detail.furnishing}: ${m.detail.furnishings[f.furnishing]}`, without: { furnishing: undefined } });
  if (f.availableBy) {
    const date = formatDate(new Date(`${f.availableBy}T00:00:00+07:00`), locale === "en" ? "en-GB" : "vi-VN");
    active.push({ label: t.moveInByValue(date), without: { availableBy: undefined } });
  }
  for (const a of f.amenities ?? []) {
    active.push({ label: m.detail.amenities[a], without: { amenities: f.amenities?.filter((x) => x !== a) } });
  }

  return (
    <ChipRow label={t.filters}>
      {active.map(({ label, without }) => (
        <li key={label} className="shrink-0">
          <Link
            href={searchHref({ ...f, ...without, page: 1 })}
            rel="nofollow"
            aria-label={t.removeFilter(label)}
            className="flex items-center gap-1.5 rounded-full border border-brand bg-brand-soft px-3.5 py-1.5 text-sm text-brand transition-colors hover:bg-white"
          >
            {label}
            <XIcon className="h-3.5 w-3.5" />
          </Link>
        </li>
      ))}
      <li className="shrink-0">
        <Link href={searchHref({ ...f, ...NO_EXTRA_FILTERS, page: 1 })} rel="nofollow" className="block px-2 py-1.5 text-sm font-semibold text-ink underline hover:text-brand">
          {t.clear}
        </Link>
      </li>
    </ChipRow>
  );
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-xs font-semibold text-ink-muted">{label}</span>
      <ul className="no-scrollbar -mr-4 flex gap-2 overflow-x-auto pr-4 sm:mr-0 sm:flex-wrap sm:overflow-visible sm:pr-0">{children}</ul>
    </div>
  );
}

/** `nofollow`: price / bedroom links lead to noindex pages, so crawlers needn't follow them. */
function Chip({ href, active, nofollow, children }: { href: string; active: boolean; nofollow?: boolean; children: React.ReactNode }) {
  return (
    <li className="shrink-0">
      <Link
        href={href}
        rel={nofollow ? "nofollow" : undefined}
        aria-current={active ? "page" : undefined}
        className={`block rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
          active ? "border-ink bg-ink text-white" : "border-line text-ink hover:border-ink"
        }`}
      >
        {children}
      </Link>
    </li>
  );
}

function Pagination({ f, pageCount, locale }: { f: SearchFilters; pageCount: number; locale: Locale }) {
  const t = getMessages(locale).search;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === pageCount || Math.abs(p - f.page) <= 1);
  const link = "grid h-10 min-w-10 place-items-center rounded-full px-3 text-sm";

  return (
    <nav aria-label={t.pagination} className="mt-12 flex items-center justify-center gap-1">
      {f.page > 1 && <Link href={searchHref({ ...f, page: f.page - 1 })} className={`${link} hover:bg-slate-100`}>{t.prev}</Link>}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-ink-muted">…</span>}
          <Link
            href={searchHref({ ...f, page: p })}
            aria-current={p === f.page ? "page" : undefined}
            className={`${link} ${p === f.page ? "bg-ink font-semibold text-white" : "hover:bg-slate-100"}`}
          >
            {p}
          </Link>
        </span>
      ))}
      {f.page < pageCount && <Link href={searchHref({ ...f, page: f.page + 1 })} className={`${link} hover:bg-slate-100`}>{t.next}</Link>}
    </nav>
  );
}

export function ResultsSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
      <div className="mt-4 h-9 w-80 max-w-full animate-pulse rounded-lg bg-slate-100" />
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-square animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
