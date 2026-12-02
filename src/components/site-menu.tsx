"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { getMessages, LOCALE_COOKIE, LOCALES, MESSAGES, type Locale } from "@/lib/i18n/messages";
import { GlobeIcon, MenuIcon } from "./icons";

type MenuUser = { name: string; dashboardHref: string; role: string } | null;

type MenuLink = { href: string; label: "viewings" | "messages" | "saved" | "report" | "hostRequests" | "hostListings" | "hostNew" };

/** Extra links per role; agents and admins use the tabs of their dashboard. */
const ROLE_LINKS: Record<string, MenuLink[] | undefined> = {
  client: [
    { href: "/account/viewings", label: "viewings" },
    { href: "/account/enquiries", label: "messages" },
    { href: "/account/saved", label: "saved" },
    { href: "/account/reports", label: "report" },
  ],
  host: [
    { href: "/host/requests", label: "hostRequests" },
    { href: "/host/listings", label: "hostListings" },
    { href: "/host/requests/new", label: "hostNew" },
  ],
};

/** Remember the choice for a year; the server reads it on every request. */
function saveLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * The ☰ button in the header and its dropdown: language switch + log in / sign up
 * (or dashboard / log out when signed in).
 */
export function SiteMenu({ locale, user }: { locale: Locale; user: MenuUser }) {
  const t = getMessages(locale);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  // Close on a click outside or Escape (focus goes back to the button).
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector<HTMLButtonElement>("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function switchTo(next: Locale) {
    if (next === locale) return;
    saveLocale(next);
    startTransition(() => router.refresh()); // server components re-render in the new language
  }

  const item = "block w-full px-5 py-3 text-left text-[15px] text-ink transition-colors hover:bg-slate-50";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={t.menu.open}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((o) => !o)}
        className={`grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-ink transition hover:bg-slate-200 ${open ? "shadow-pill" : ""}`}
      >
        <MenuIcon />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-14 z-40 w-72 origin-top-right animate-preview-in overflow-hidden rounded-2xl bg-white py-2 shadow-[0_10px_40px_rgba(15,23,42,0.18)] ring-1 ring-black/5"
        >
          <div className="px-5 py-3">
            <p className="flex items-center gap-3 text-[15px] text-ink">
              <GlobeIcon />
              {t.menu.language}
            </p>
            <div role="group" aria-label={t.menu.language} className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1">
              {LOCALES.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="menuitemradio"
                  aria-checked={l === locale}
                  disabled={pending}
                  onClick={() => switchTo(l)}
                  className={`rounded-full py-1.5 text-sm font-medium transition ${
                    l === locale ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {MESSAGES[l].languageName}
                </button>
              ))}
            </div>
          </div>

          <div className="my-2 border-t border-line" />

          {user ? (
            <>
              <p className="truncate px-5 pb-1 pt-2 text-sm text-ink-muted">{t.menu.hello(user.name)}</p>
              <Link href={user.dashboardHref} role="menuitem" onClick={() => setOpen(false)} className={`${item} font-semibold`}>
                {t.menu.dashboard}
              </Link>
              {ROLE_LINKS[user.role]?.map(({ href, label }) => (
                <Link key={href} href={href} role="menuitem" onClick={() => setOpen(false)} className={item}>
                  {t.menu[label]}
                </Link>
              ))}
              <Link href="/account/password" role="menuitem" onClick={() => setOpen(false)} className={item}>
                {t.menu.changePassword}
              </Link>
              <button type="button" role="menuitem" onClick={() => signOut({ callbackUrl: "/" })} className={item}>
                {t.menu.logout}
              </button>
            </>
          ) : (
            <Link href="/login" role="menuitem" onClick={() => setOpen(false)} className={item}>
              {t.menu.loginOrSignup}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
