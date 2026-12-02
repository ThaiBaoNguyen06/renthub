import Link from "next/link";
import { Suspense } from "react";
import { dashboardPath, getCurrentUser, getSession } from "@/lib/auth";
import { getMessages, type Locale } from "@/lib/i18n/messages";
import { countClientUnread } from "@/services/enquiry-service";
import { UserIcon } from "./icons";
import { SiteMenu } from "./site-menu";
import { UnreadBadge } from "./unread-badge";

/** Account icon + ☰ menu for the signed-in visitor. Reads the session: render inside <Suspense>. */
export async function UserMenu({ locale }: { locale: Locale }) {
  const session = await getSession();
  if (!session) return <GuestMenu locale={locale} />;

  const t = getMessages(locale);
  const href = dashboardPath(session.user.role);
  const isClient = session.user.role === "client";
  const name = session.user.name?.trim() || session.user.email || "";
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      <Link
        href={href}
        aria-label={t.menu.account}
        title={name}
        className="relative grid h-11 w-11 place-items-center rounded-full bg-ink text-sm font-semibold uppercase text-white transition-opacity hover:opacity-90"
      >
        {name.charAt(0) || <UserIcon />}
        {isClient && <Suspense fallback={null}><ClientUnread label={t.menu.unread} /></Suspense>}
      </Link>
      <SiteMenu locale={locale} user={{ name, dashboardHref: href, messagesHref: isClient ? "/account/enquiries" : undefined }} />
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
