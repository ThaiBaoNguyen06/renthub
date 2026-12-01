import Link from "next/link";
import { Suspense } from "react";
import { BuildingIcon, DoorIcon, GridIcon, HomeIcon, SofaIcon, StoreIcon, TreeIcon } from "./icons";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import type { SearchFilters } from "@/lib/search-params";
import { SearchBar } from "./search-bar";
import { GuestMenu, UserMenu } from "./user-menu";

const CATEGORIES = [
  { value: undefined, Icon: GridIcon },
  { value: "apartment", Icon: BuildingIcon },
  { value: "house", Icon: HomeIcon },
  { value: "townhouse", Icon: StoreIcon },
  { value: "villa", Icon: TreeIcon },
  { value: "studio", Icon: SofaIcon },
  { value: "room", Icon: DoorIcon },
] as const;

export function Logo({ locale = DEFAULT_LOCALE }: { locale?: Locale }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
      aria-label={getMessages(locale).header.home}
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white">
        <HomeIcon className="h-5 w-5" />
      </span>
      <span className="text-xl font-bold tracking-tight text-brand">RentHub</span>
    </Link>
  );
}

/**
 * `compact`: logo + account only (listing pages), without the type tabs and search bar.
 * `search`: current filters, so the search bar shows what the visitor picked.
 * `locale`: pages resolve it inside <Suspense> (cookie); the static fallback is Vietnamese.
 */
export function SiteHeader({ activeType, compact = false, search, locale = DEFAULT_LOCALE }: {
  activeType?: string; compact?: boolean; search?: Partial<SearchFilters>; locale?: Locale;
}) {
  const t = getMessages(locale);
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className={`mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 pt-4 sm:px-6 lg:px-10 ${compact ? "pb-4" : ""}`}>
          <Logo locale={locale} />
          <div className="flex items-center gap-1 sm:gap-2">
            <Link
              href="/register?role=host"
              className="hidden rounded-full px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-slate-100 md:block"
            >
              {t.header.becomeHost}
            </Link>
            {/* The session is read per request, so it sits inside Suspense */}
            <Suspense fallback={<GuestMenu locale={locale} />}>
              <UserMenu locale={locale} />
            </Suspense>
          </div>
        </div>

        {!compact && (
        <nav aria-label={t.header.categories} className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <ul className="no-scrollbar -mb-px mt-2 flex gap-6 overflow-x-auto sm:justify-center sm:gap-8">
            {CATEGORIES.map(({ value, Icon }) => {
              const active = activeType === value;
              const label = value ? t.types[value] : t.header.all;
              return (
                <li key={label} className="shrink-0">
                  <Link
                    href={value ? `/?loai=${value}` : "/"}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 flex-col items-center gap-1 border-b-2 pb-2 pt-1 text-xs font-medium transition-colors sm:text-sm ${
                      active ? "border-ink text-ink" : "border-transparent text-ink-muted hover:border-line hover:text-ink"
                    }`}
                  >
                    <Icon className="h-6 w-6" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        )}
      </header>

      {/* Not sticky: on phones the full form would cover half the screen while scrolling. */}
      {!compact && (
        <div className="border-b border-line bg-slate-50 px-4 py-5 sm:px-6">
          <SearchBar current={search} locale={locale} />
        </div>
      )}
    </>
  );
}
