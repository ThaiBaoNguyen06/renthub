import Link from "next/link";
import { Suspense } from "react";
import { CalendarIcon, ChartIcon, FileIcon, GridIcon, HomeIcon, MessageIcon, WalletIcon } from "@/components/icons";
import { Logo } from "@/components/site-header";
import { UnreadBadge } from "@/components/unread-badge";
import { GuestMenu, UserMenu } from "@/components/user-menu";
import { getCurrentUser } from "@/lib/auth";
import { WithLocale } from "@/lib/i18n/server";
import { countAgentAttention } from "@/services/enquiry-service";
import { countPendingViewings } from "@/services/viewing-service";

const TABS = [
  { key: "overview", href: "/agent", label: "Tổng quan", Icon: GridIcon },
  { key: "requests", href: "/agent/requests", label: "Hồ sơ", Icon: FileIcon },
  { key: "listings", href: "/agent/listings", label: "Tin đăng", Icon: HomeIcon },
  { key: "prices", href: "/agent/prices", label: "Giá thuê", Icon: ChartIcon },
  { key: "enquiries", href: "/agent/enquiries", label: "Liên hệ", Icon: MessageIcon },
  { key: "viewings", href: "/agent/viewings", label: "Lịch hẹn", Icon: CalendarIcon },
  { key: "commissions", href: "/agent/commissions", label: "Hoa hồng", Icon: WalletIcon },
] as const;

/** Frame for every /agent page, in the style of the public homepage: logo, icon tabs, content. */
export function AgentShell({ title, active, children }: {
  title: string; active: (typeof TABS)[number]["key"]; children: React.ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 pt-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">Agent</span>
          </div>
          <WithLocale>
            {(locale) => (
              <Suspense fallback={<GuestMenu locale={locale} />}>
                <UserMenu locale={locale} />
              </Suspense>
            )}
          </WithLocale>
        </div>
        <nav aria-label="Khu vực môi giới" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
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
                  {key === "enquiries" && <Suspense fallback={null}><WaitingConversations /></Suspense>}
                  {key === "viewings" && <Suspense fallback={null}><PendingViewings /></Suspense>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10">
        <h1 className="mb-6 text-2xl font-bold">{title}</h1>
        {/* Everything below reads the session, so it streams in behind Suspense. */}
        <Suspense fallback={<p className="text-ink-muted">Đang tải...</p>}>{children}</Suspense>
      </main>
    </>
  );
}

async function PendingViewings() {
  const user = await getCurrentUser();
  if (user?.role !== "agent") return null;
  return <UnreadBadge count={await countPendingViewings(user)} label="lịch hẹn chờ xác nhận" className="absolute -right-2 top-0" />;
}

async function WaitingConversations() {
  const user = await getCurrentUser();
  if (user?.role !== "agent") return null; // the page itself refuses the visitor
  return <UnreadBadge count={await countAgentAttention(user)} label="cuộc trò chuyện cần xem" className="absolute -right-2 top-0" />;
}
