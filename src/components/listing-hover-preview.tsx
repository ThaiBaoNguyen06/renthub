"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Locale } from "@/lib/i18n/messages";
import { PhotoCarousel } from "./photo-carousel";

/** How long the mouse must rest on a card before the preview opens. */
const HOVER_DELAY_MS = 1500;
const GAP = 12; // min distance from the window edge

type Props = {
  href: string;
  images: string[];
  alt: string;
  locale?: Locale;
  heading: string;
  /** Basic info under the heading; full details live on the listing page. */
  info: React.ReactNode;
  children: React.ReactNode; // the small card
};

type Box = { left: number; top: number; width: number };

/**
 * Desktop only: rest the mouse on a card → a bigger rounded card pops up over it
 * with a photo carousel (‹ › arrows) and basic info. Click → listing page.
 * Rendered in a portal so the carousel row's overflow doesn't clip it.
 */
export function ListingHoverPreview({ href, images, alt, locale, heading, info, children }: Props) {
  const anchor = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [box, setBox] = useState<Box | null>(null);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const close = useCallback(() => { cancel(); setBox(null); }, []);

  const open = () => {
    const el = anchor.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.min(Math.max(r.width * 1.5, 360), 460, window.innerWidth - GAP * 2);
    const height = width * 0.625 + 150; // photo (16:10) + text block
    const left = Math.min(Math.max(r.left + r.width / 2 - width / 2, GAP), window.innerWidth - width - GAP);
    const top = Math.min(Math.max(r.top - 24, GAP), window.innerHeight - height - GAP);
    setBox({ left, top, width });
  };

  const onEnter = () => {
    // Phones and tablets have no hover: they swipe photos on the card itself.
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    cancel();
    timer.current = setTimeout(open, HOVER_DELAY_MS);
  };

  // A fixed-position preview would drift away from its card when the page scrolls.
  useEffect(() => {
    if (!box) return;
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [box, close]);

  useEffect(() => cancel, []);

  return (
    <div ref={anchor} onMouseEnter={onEnter} onMouseLeave={() => { if (!box) cancel(); }}>
      {children}
      {box &&
        createPortal(
          <div
            onMouseLeave={close}
            style={{ left: box.left, top: box.top, width: box.width }}
            className="fixed z-50 origin-center animate-preview-in rounded-3xl bg-white p-3 shadow-[0_20px_50px_rgba(15,23,42,0.25)] ring-1 ring-black/5"
          >
            <PhotoCarousel images={images} alt={alt} locale={locale} arrows sizes="460px" className="aspect-[16/10] rounded-2xl" />
            <Link href={href} className="block rounded-xl px-1.5 pb-1 pt-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
              <h3 className="text-lg font-bold leading-tight">{heading}</h3>
              <div className="mt-1.5 text-sm text-ink-muted">{info}</div>
            </Link>
          </div>,
          document.body,
        )}
    </div>
  );
}
