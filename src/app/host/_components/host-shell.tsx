import Link from "next/link";
import { Suspense } from "react";
import { FileIcon, GridIcon, HomeIcon } from "@/components/icons";
import { Logo } from "@/components/site-header";
import { GuestMenu, UserMenu } from "@/components/user-menu";
import { WithLocale } from "@/lib/i18n/server";

const TABS = [
  { key: "overview", href: "/host", label: "Tổng quan", Icon: GridIcon },
  { key: "requests", href: "/host/requests", label: "Hồ sơ", Icon: FileIcon },
  { key: "listings", href: "/host/listings", label: "Tin đăng", Icon: HomeIcon },
] as const;

/** Frame for every /host page, in the same style as the Agent workspace. */
export function HostShell({ title, active, children }: {
  title: string; active: (typeof TABS)[number]["key"] | "new"; children: React.ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 pt-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">Host</span>
          </div>
          <WithLocale>
            {(locale) => (
              <Suspense fallback={<GuestMenu locale={locale} />}>
                <UserMenu locale={locale} />
              </Suspense>
            )}
          </WithLocale>
        </div>
        <nav aria-label="Khu vực chủ nhà" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <ul className="no-scrollbar -mb-px mt-2 flex gap-6 overflow-x-auto sm:justify-center sm:gap-10">
            {TABS.map(({ key, href, label, Icon }) => (
              <li key={key} className="shrink-0">
                <Link
                  href={href}
                  aria-current={active === key ? "page" : undefined}
                  className={`flex min-h-11 flex-col items-center gap-1 border-b-2 pb-2 pt-1 text-xs font-medium transition-colors sm:text-sm ${
                    active === key ? "border-ink text-ink" : "border-transparent text-ink-muted hover:border-line hover:text-ink"
                  }`}
                >
                  <Icon />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">{title}</h1>
          {active !== "new" && (
            <Link href="/host/requests/new" className="rounded-full bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-hover">
              + Gửi hồ sơ mới
            </Link>
          )}
        </div>
        {/* Everything below reads the session, so it streams in behind Suspense. */}
        <Suspense fallback={<p className="text-ink-muted">Đang tải...</p>}>{children}</Suspense>
      </main>
    </>
  );
}
