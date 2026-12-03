import Link from "next/link";
import { Suspense } from "react";
import { dashboardPath, getCurrentUser } from "@/lib/auth";
import { getMessages, type Locale } from "@/lib/i18n/messages";
import { countClientUnread } from "@/services/enquiry-service";
import { Avatar } from "./avatar";
import { UserIcon } from "./icons";
import { NotificationBell } from "./notification-bell";
import { SiteMenu } from "./site-menu";
import { UnreadBadge } from "./unread-badge";

/** Account icon + ☰ menu for the signed-in visitor. Reads the session: render inside <Suspense>. */
export async function UserMenu({ locale }: { locale: Locale }) {
  const user = await getCurrentUser();
  if (!user) return <GuestMenu locale={locale} />;

  const t = getMessages(locale);
  const href = dashboardPath(user.role);
  const isClient = user.role === "client";
  const name = user.name.trim() || user.email;
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <NotificationBell locale={locale} />
      <Link
        href={href}
        aria-label={t.menu.account}
        title={name}
        className="relative rounded-full transition-opacity hover:opacity-90"
      >
        <Avatar name={name} path={user.avatarPath} className="h-11 w-11 text-sm" />
        {isClient && <Suspense fallback={null}><ClientUnread label={t.menu.unread} /></Suspense>}
      </Link>
      <SiteMenu locale={locale} user={{ name, dashboardHref: href, role: user.role }} />
    </div>
  );
}

/** Agents have their own number on the "Liên hệ" tab. */
async function ClientUnread({ label }: { label: string }) {
  const user = await getCurrentUser();
  if (user?.role !== "client") return null;
  return <UnreadBadge count={await countClientUnread(user)} label={label} className="absolute -right-1 -top-1" />;
}

/** Guests, and the Suspense fallback while the session loads. */
export function GuestMenu({ locale }: { locale: Locale }) {
  const t = getMessages(locale);
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <Link
        href="/login"
        aria-label={t.menu.login}
        className="grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-ink transition-colors hover:bg-slate-200"
      >
        <UserIcon />
      </Link>
      <SiteMenu locale={locale} user={null} />
    </div>
  );
}
