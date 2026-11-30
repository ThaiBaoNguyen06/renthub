import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getWardBySlug, getWards } from "@/db/queries/public-listings";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getLocale } from "@/lib/i18n/server";
import { parseSearchFilters } from "@/lib/search-params";
import { ResultsSkeleton, SearchView, searchMetadata } from "../search-view";

// One page per ward, prerendered at build (4 wards). Filters other than the ward
// (?loai=, ?gia=, ?phong=, ?trang=) are read at request time inside <Suspense>.
type Props = PageProps<"/thue-nha-quan-7/[ward]">;

export async function generateStaticParams() {
  return (await getWards()).map((w) => ({ ward: w.slug }));
}

export async function generateMetadata({ params, searchParams }: Props) {
  const ward = await getWardBySlug((await params).ward);
  if (!ward) return {};
  return searchMetadata(parseSearchFilters(await searchParams), ward);
}

export default function WardPage({ params, searchParams }: Props) {
  return (
    <>
      <Suspense fallback={<SiteHeader />}>
        <Header params={params} searchParams={searchParams} />
      </Suspense>
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10">
        <Suspense fallback={<ResultsSkeleton />}>
          <Results params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Header({ params, searchParams }: Props) {
  const [{ ward }, f, locale] = [await params, parseSearchFilters(await searchParams), await getLocale()];
  return <SiteHeader activeType={f.type} search={{ ...f, wardSlug: ward }} locale={locale} />;
}

async function Results({ params, searchParams }: Props) {
  const ward = await getWardBySlug((await params).ward);
  if (!ward) notFound();
  return <SearchView filters={parseSearchFilters(await searchParams)} ward={ward} locale={await getLocale()} />;
}
