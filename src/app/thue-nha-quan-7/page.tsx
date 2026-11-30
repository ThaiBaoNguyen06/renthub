import { Suspense } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getLocale } from "@/lib/i18n/server";
import { parseSearchFilters } from "@/lib/search-params";
import { ResultsSkeleton, SearchView, searchMetadata } from "./search-view";

// Whole-district search. ?phuong= never reaches here: proxy.ts redirects it to /thue-nha-quan-7/[ward].
// Static shell; the results read searchParams, so they stream in inside <Suspense>.
type Props = PageProps<"/thue-nha-quan-7">;

export async function generateMetadata({ searchParams }: Props) {
  return searchMetadata(parseSearchFilters(await searchParams));
}

export default function SearchPage({ searchParams }: Props) {
  return (
    <>
      <Suspense fallback={<SiteHeader />}>
        <Header searchParams={searchParams} />
      </Suspense>
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10">
        <Suspense fallback={<ResultsSkeleton />}>
          <Results searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Header({ searchParams }: Pick<Props, "searchParams">) {
  const [f, locale] = [parseSearchFilters(await searchParams), await getLocale()];
  return <SiteHeader activeType={f.type} search={{ ...f, wardSlug: undefined }} locale={locale} />;
}

async function Results({ searchParams }: Pick<Props, "searchParams">) {
  const [f, locale] = [parseSearchFilters(await searchParams), await getLocale()];
  return <SearchView filters={{ ...f, wardSlug: undefined }} locale={locale} />;
}
