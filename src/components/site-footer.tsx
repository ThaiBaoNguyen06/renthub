import { cacheLife } from "next/cache";
import Link from "next/link";
import { getWards } from "@/db/queries/public-listings";
import { JsonLd } from "./json-ld";
import { Logo } from "./site-header";
import { organizationLd } from "@/lib/seo";
import { getMessages, type Locale } from "@/lib/i18n/messages";
import { WithLocale } from "@/lib/i18n/server";

export function SiteFooter() {
  return <WithLocale>{(locale) => <FooterContent locale={locale} />}</WithLocale>;
}

// Cached per language: ward links come from the database; the year is computed inside the cache scope.
async function FooterContent({ locale }: { locale: Locale }) {
  "use cache";
  cacheLife("days");
  const wardList = await getWards();
  const t = getMessages(locale).footer;

  return (
    <footer className="border-t border-line bg-slate-50">
      <JsonLd data={organizationLd} />
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:justify-between lg:px-10">
        <div className="space-y-2">
          <Logo locale={locale} />
          <p className="max-w-sm text-sm text-ink-muted">{t.tagline}</p>
        </div>
        <nav aria-label={t.areas} className="text-sm">
          <p className="mb-2 font-semibold">{t.areas}</p>
          <ul className="grid grid-cols-2 gap-x-8 gap-y-2 text-ink-muted">
            <li>
              <Link href="/thue-nha-quan-7" className="hover:text-ink hover:underline">{t.wholeDistrict}</Link>
            </li>
            {wardList.map((w) => (
              <li key={w.id}>
                <Link href={`/thue-nha-quan-7/${w.slug}`} className="hover:text-ink hover:underline">
                  {t.ward(w.name)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="border-t border-line py-4 text-center text-xs text-ink-muted">© {new Date().getFullYear()} RentHub</p>
    </footer>
  );
}
