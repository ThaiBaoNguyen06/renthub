"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

/**
 * Listing page photos: one big photo with ‹ › arrows and a counter,
 * thumbnails underneath on larger screens, swipe on phones.
 */
export function DetailGallery({ images, alt, locale = DEFAULT_LOCALE, initialIndex = 0, priority = true }: {
  images: string[]; alt: string; locale?: Locale; initialIndex?: number; priority?: boolean;
}) {
  const t = getMessages(locale).photos;
  const [index, setIndex] = useState(initialIndex);
  const touchX = useRef<number | null>(null);
  const last = images.length - 1;
  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));

  return (
    <div>
      <div
        className="relative aspect-[4/3] touch-pan-y overflow-hidden rounded-3xl bg-slate-100"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        }}
      >
        <Image
          key={images[index]}
          src={images[index]}
          alt={index === 0 ? alt : t.nth(alt, index + 1)}
          fill
          priority={priority && index === 0}
          sizes="(min-width: 1024px) 64rem, 100vw"
          className="object-cover"
        />

        <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
          {index + 1} / {images.length}
        </span>

        {index > 0 && <Arrow side="left" label={t.prev} onClick={() => go(index - 1)} />}
        {index < last && <Arrow side="right" label={t.next} onClick={() => go(index + 1)} />}
      </div>

      {/* Thumbnails: tablet and up (phones swipe instead) */}
      <ul className="mt-3 hidden grid-cols-5 gap-3 sm:grid">
        {images.map((src, i) => (
          <li key={src + i}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-label={t.view(i + 1)}
              aria-current={i === index}
              className={`relative block aspect-[4/3] w-full overflow-hidden rounded-xl transition ${
                i === index ? "ring-2 ring-ink ring-offset-2" : "opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={src} alt="" fill sizes="12vw" className="object-cover" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Arrow({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`absolute top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:scale-105 hover:bg-white ${
        side === "left" ? "left-4" : "right-4"
      }`}
    >
      {side === "left" ? <ChevronLeftIcon /> : <ChevronRightIcon />}
    </button>
  );
}
