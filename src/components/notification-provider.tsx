"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useRef, useState } from "react";
import { getMessages, type Locale } from "@/lib/i18n/messages";
import type { NotificationFeed, NotificationItem } from "@/services/notification-service";
import { XIcon } from "./icons";

// Notifications (spec §10). Lives in the root layout, so popups and the timer survive page changes.
// It stays quiet until a bell (only rendered for a logged-in person) calls start().

const POLL_MS = 20_000;
const RETRY_MS = 60_000;
const TOAST_MS = 8_000;
const MAX_TOASTS = 3;
const SEEN_KEY = "renthub-notified"; // time of the latest notification this browser has shown as a popup
const EMPTY: NotificationFeed = { unread: 0, items: [] };

type Ctx = NotificationFeed & {
  start: (locale: Locale) => void;
  markRead: (read: string[] | "all") => void;
};
const Context = createContext<Ctx | null>(null);

export function useNotifications() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useNotifications must be used inside <NotificationProvider>");
  return ctx;
}

/** null = logged out. */
async function ask(read?: string[] | "all"): Promise<NotificationFeed | null> {
  const res = await fetch("/api/notifications", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ read }),
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** What is newer than the last popup, and remembers it. The first visit of a browser shows no old ones. */
function takeFresh(items: NotificationItem[]) {
  const latest = Math.max(0, ...items.map((n) => n.at));
  try {
    const seen = localStorage.getItem(SEEN_KEY);
    if (seen === null || latest > Number(seen)) localStorage.setItem(SEEN_KEY, String(latest));
    return seen === null ? [] : items.filter((n) => !n.read && n.at > Number(seen));
  } catch {
    return []; // storage blocked: the bell still works
  }
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale | null>(null); // null = no bell yet
  const [feed, setFeed] = useState(EMPTY);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const router = useRouter();
  const latestAsk = useRef(0);
  const active = locale !== null;

  const sync = useCallback(async (read?: string[] | "all") => {
    const turn = ++latestAsk.current;
    const data = await ask(read);
    if (turn !== latestAsk.current) return; // a newer request is on its way
    if (!data) {
      setLocale(null);
      setFeed(EMPTY);
      setToasts([]);
      return;
    }
    // Someone looking at the page a notification is about does not need to be told.
    const seenHere = data.items.filter((n) => !n.read && n.href === window.location.pathname).map((n) => n.id);
    const items = data.items.map((n) => (seenHere.includes(n.id) ? { ...n, read: true } : n));
    setFeed({ unread: data.unread - seenHere.length, items });
    if (seenHere.length > 0) ask(seenHere).catch(() => {}); // next poll tries again

    const fresh = takeFresh(items);
    if (fresh.length > 0) {
      setToasts((old) => [...fresh, ...old.filter((o) => fresh.every((f) => f.id !== o.id))].slice(0, MAX_TOASTS));
      router.refresh(); // unread numbers and lists on the page
    }
  }, [router]);

  // Ask now, every 20 seconds, and when the tab comes back to the front.
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    async function poll() {
      clearTimeout(timer);
      if (stopped || document.hidden) return; // visibilitychange starts it again
      const delay = await sync().then(() => POLL_MS, () => RETRY_MS);
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(poll, delay);
    }
    document.addEventListener("visibilitychange", poll);
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [active, sync]);

  const markRead = useCallback((read: string[] | "all") => {
    sync(read).catch(() => {});
  }, [sync]);

  const dismiss = useCallback((id: string) => setToasts((old) => old.filter((t) => t.id !== id)), []);

  return (
    <Context.Provider value={{ ...feed, start: setLocale, markRead }}>
      {children}
      {/* Its own Suspense: usePathname() is request-time on pages with a dynamic segment,
          and the page itself must stay in the prerendered HTML. */}
      {locale && <Suspense><Toasts toasts={toasts} locale={locale} onClose={dismiss} /></Suspense>}
    </Context.Provider>
  );
}

function Toasts({ toasts, locale, onClose }: { toasts: NotificationItem[]; locale: Locale; onClose: (id: string) => void }) {
  const pathname = usePathname();
  const { items, markRead } = useNotifications();

  // Opening a page reads what is about it, however the person got there.
  useEffect(() => {
    const ids = items.filter((n) => !n.read && n.href === pathname).map((n) => n.id);
    if (ids.length > 0) markRead(ids);
  }, [pathname, items, markRead]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 top-20 z-50 flex flex-col gap-3 sm:left-auto sm:right-6 sm:w-96">
      {toasts.filter((t) => t.href !== pathname).map((t) => (
        <Toast key={`${t.id}-${t.at}`} item={t} locale={locale} onClose={onClose} />
      ))}
    </div>
  );
}

/** Title and home of a notification, shared by the popup and the bell. */
export function NotificationText({ item, locale }: { item: NotificationItem; locale: Locale }) {
  return (
    <>
      <span className="block text-sm font-semibold text-ink">
        {getMessages(locale).notifications.kinds[item.kind]}{item.count > 1 && ` (${item.count})`}
      </span>
      {item.subject && <span className="mt-0.5 block truncate text-sm text-ink-muted">{item.subject}</span>}
    </>
  );
}

/** Hides itself after a while, but not while someone is pointing at it or has it focused. */
function Toast({ item, locale, onClose }: { item: NotificationItem; locale: Locale; onClose: (id: string) => void }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => onClose(item.id), TOAST_MS);
    return () => clearTimeout(timer);
  }, [held, item.id, onClose]);

  return (
    <div
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
      className="pointer-events-auto flex animate-preview-in items-start rounded-2xl border-l-4 border-brand bg-white shadow-[0_10px_40px_rgba(15,23,42,0.18)] ring-1 ring-black/5"
    >
      <Link href={item.href} onClick={() => onClose(item.id)} className="min-w-0 flex-1 rounded-2xl p-4">
        <NotificationText item={item} locale={locale} />
      </Link>
      <button
        type="button" onClick={() => onClose(item.id)} aria-label={getMessages(locale).notifications.close}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-muted hover:text-ink"
      >
        <XIcon />
      </button>
    </div>
  );
}
