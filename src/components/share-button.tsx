"use client";

import { useEffect, useState } from "react";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { ShareIcon } from "./icons";

/** Native share sheet on phones; copies the link elsewhere. */
export function ShareButton({ title, locale = DEFAULT_LOCALE }: { title: string; locale?: Locale }) {
  const t = getMessages(locale).detail;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(id);
  }, [copied]);

  async function onClick() {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* closed by the user */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch { /* clipboard blocked: nothing to do */ }
  }

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={onClick}
        className="flex h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-ink underline underline-offset-2 hover:bg-slate-100"
      >
        <ShareIcon />
        {t.share}
      </button>
      {copied && (
        <span role="status" className="absolute right-0 top-12 z-10 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg">
          {t.linkCopied}
        </span>
      )}
    </span>
  );
}
