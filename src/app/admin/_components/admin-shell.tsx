import Link from "next/link";
import { Suspense } from "react";
import { ClockIcon, FlagIcon, GridIcon, UserIcon, UsersIcon } from "@/components/icons";
import { Logo } from "@/components/site-header";
import { UnreadBadge } from "@/components/unread-badge";
import { GuestMenu, UserMenu } from "@/components/user-menu";
import { getCurrentUser } from "@/lib/auth";
import { WithLocale } from "@/lib/i18n/server";
import { countReports } from "@/services/report-service";

const TABS = [
  { key: "overview", href: "/admin", label: "Tổng quan", Icon: GridIcon },
  { key: "agents", href: "/admin/agents", label: "Môi giới", Icon: UserIcon },
  { key: "customers", href: "/admin/customers", label: "Khách hàng", Icon: UsersIcon },
  { key: "reports", href: "/admin/reports", label: "Vấn đề", Icon: FlagIcon },
  { key: "history", href: "/admin/history", label: "Lịch sử", Icon: ClockIcon },
] as const;

/** Frame for every /admin page (spec §9), same style as the Agent area. */
export function AdminShell({ title, active, children }: {
  title: string; active: (typeof TABS)[number]["key"]; children: React.ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">Admin</span>
          </div>
          <WithLocale>
            {(locale) => (
              <Suspense fallback={<GuestMenu locale={locale} />}>
                <UserMenu locale={locale} />
              </Suspense>
            )}
          </WithLocale>
        </div>
        <nav aria-label="Khu vực quản trị" className="mx-auto max-w-6xl px-4 sm:px-6">
          <ul className="no-scrollbar -mb-px mt-2 flex gap-6 overflow-x-auto sm:justify-center sm:gap-10">
            {TABS.map(({ key, href, label, Icon }) => (
              <li key={key} className="shrink-0">
                <Link
                  href={href}
                  aria-current={active === key ? "page" : undefined}
                  className={`relative flex min-h-11 flex-col items-center gap-1 border-b-2 pb-2 pt-1 text-xs font-medium transition-colors sm:text-sm ${
                    active === key ? "border-ink text-ink" : "border-transparent text-ink-muted hover:border-line hover:text-ink"
                  }`}
                >
                  <Icon />
                  {label}
                  {key === "reports" && <Suspense fallback={null}><NewReports /></Suspense>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold">{title}</h1>
        {/* Everything below reads the session, so it streams in behind Suspense. */}
        <Suspense fallback={<p className="text-ink-muted">Đang tải...</p>}>{children}</Suspense>
      </main>
    </>
  );
}

async function NewReports() {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return null; // the page itself refuses the visitor
  return <UnreadBadge count={(await countReports(user)).new} label="báo cáo mới" className="absolute -right-2 top-0" />;
}
