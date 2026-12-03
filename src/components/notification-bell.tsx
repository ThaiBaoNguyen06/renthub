"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { getMessages, type Locale } from "@/lib/i18n/messages";
import { BellIcon } from "./icons";
import { NotificationText, useNotifications } from "./notification-provider";
import { UnreadBadge } from "./unread-badge";
import { useDismiss } from "./use-dismiss";

/** Render only for a logged-in person: it starts the polling in NotificationProvider. */
export function NotificationBell({ locale }: { locale: Locale }) {
  const { unread, items, start, markRead } = useNotifications();
  const t = getMessages(locale).notifications;
  const [open, setOpen] = useState(false);
  const root = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const panelId = useId();

  useEffect(() => start(locale), [start, locale]);

  return (
    <div ref={root} className="sm:relative">
      <button
        type="button"
        aria-label={t.open}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="relative grid h-11 w-11 place-items-center rounded-full text-ink transition-colors hover:bg-slate-100"
      >
        <BellIcon />
        <UnreadBadge count={unread} label={t.unread} className="absolute -right-0.5 -top-0.5" />
      </button>

      {open && (
        // On phones it spans the header, which is the nearest positioned parent.
        <div
          id={panelId}
          className="absolute inset-x-3 top-16 z-40 animate-preview-in overflow-hidden rounded-2xl bg-white shadow-[0_10px_40px_rgba(15,23,42,0.18)] ring-1 ring-black/5 sm:left-auto sm:right-0 sm:top-14 sm:w-96"
        >
          <div className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-5">
            <h2 className="font-semibold">{t.title}</h2>
            {unread > 0 && (
              <button type="button" onClick={() => markRead("all")} className="min-h-11 text-sm font-medium text-brand hover:underline">
                {t.markAll}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-ink-muted">{t.empty}</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    onClick={() => { setOpen(false); if (!n.read) markRead([n.id]); }}
                    className={`block px-5 py-3 transition-colors hover:bg-slate-50 ${n.read ? "" : "bg-brand-soft"}`}
                  >
                    <NotificationText item={n} locale={locale} />
                    <span className="mt-1 block text-xs text-ink-muted">
                      {!n.read && <span className="sr-only">{t.unread}, </span>}{n.time}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
