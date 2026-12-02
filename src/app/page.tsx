import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { latestByWard } from "@/db/queries/public-listings";
import { ShieldCheckIcon } from "@/components/icons";
import { ListingCard } from "@/components/listing-card";
import { ListingRow, RowItem } from "@/components/listing-row";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getMessages, type Locale } from "@/lib/i18n/messages";
import { getLocale, WithLocale } from "@/lib/i18n/server";
import { PROPERTY_TYPES, searchHref, type PropertyType } from "@/lib/search-params";
import { TYPE_COVERS } from "@/lib/type-covers";

// Next 16: searchParams is a Promise, and reading it is request-time work,
// so every component that awaits it sits inside <Suspense> (see HomePage).
// The language comes from a cookie: also request-time, read in the same places.
type SearchParams = PageProps<"/">["searchParams"];

async function getActiveType(searchParams: SearchParams) {
  const { loai } = await searchParams;
  return PROPERTY_TYPES.find((t) => t.value === loai)?.value as PropertyType | undefined;
}

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <Suspense fallback={<SiteHeader />}>
        <Header searchParams={searchParams} />
      </Suspense>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6 lg:px-10">
        <Suspense fallback={<ListingsSkeleton />}>
          <ListingRows searchParams={searchParams} />
        </Suspense>

        <WithLocale>{(locale) => <HomeSections locale={locale} />}</WithLocale>
      </main>

      <SiteFooter />
    </>
  );
}

function HomeSections({ locale }: { locale: Locale }) {
  const t = getMessages(locale);
  return (
    <>
      <section className="py-6" aria-labelledby="by-type">
        <h2 id="by-type" className="mb-4 text-xl font-semibold tracking-tight sm:text-2xl">
          {t.home.byType}
        </h2>
        <ul className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:px-0">
          {PROPERTY_TYPES.map((pt) => (
            <li key={pt.value} className="w-[40%] shrink-0 sm:w-[28%] lg:w-auto">
              <Link href={`/?loai=${pt.value}`} className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-slate-100">
                  <Image src={TYPE_COVERS[pt.value]} alt="" fill sizes="(min-width: 1024px) 16vw, 40vw" className="object-cover transition-transform duration-300 group-hover:scale-105" />
                </div>
                <p className="mt-2 font-medium">{t.types[pt.value]}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 flex flex-col items-start gap-6 rounded-3xl bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
        <div className="flex gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand text-white">
            <ShieldCheckIcon />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{t.home.hostTitle}</h2>
            <p className="mt-1 max-w-xl text-ink-muted">{t.home.hostText}</p>
          </div>
        </div>
        <Link
          href="/register?role=host"
          className="shrink-0 rounded-full bg-brand px-6 py-3 font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {t.home.hostCta}
        </Link>
      </section>
    </>
  );
}

async function Header({ searchParams }: { searchParams: SearchParams }) {
  const [activeType, locale] = await Promise.all([getActiveType(searchParams), getLocale()]);
  return <SiteHeader activeType={activeType} search={{ type: activeType }} locale={locale} />;
}

async function ListingRows({ searchParams }: { searchParams: SearchParams }) {
  const [activeType, locale] = await Promise.all([getActiveType(searchParams), getLocale()]);
  const t = getMessages(locale);
  // Cached query (tag "listings"): refreshed as soon as an agent publishes or archives a listing.
  const rows = await latestByWard(activeType);

  if (rows.length === 0) {
    return <p className="py-16 text-center text-ink-muted">{t.home.emptyType}</p>;
  }

  return rows.map(({ ward, items }, rowIndex) => (
    <ListingRow key={ward.slug} title={t.home.rentIn(ward.name)} href={searchHref({ wardSlug: ward.slug, type: activeType })} locale={locale}>
      {items.map((listing, i) => (
        <RowItem key={listing.id}>
          {/* Above-the-fold images load first (LCP). */}
          <ListingCard listing={listing} priority={rowIndex === 0 && i < 4} locale={locale} />
        </RowItem>
      ))}
    </ListingRow>
  ));
}

function ListingsSkeleton() {
  return (
    <div className="py-6" aria-hidden>
      <div className="mb-4 h-8 w-64 animate-pulse rounded-lg bg-slate-100" />
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="aspect-square w-[72%] shrink-0 animate-pulse rounded-2xl bg-slate-100 sm:w-[45%] md:w-[31%] lg:w-[23%] xl:w-[18.5%]" />
        ))}
      </div>
    </div>
  );
}
