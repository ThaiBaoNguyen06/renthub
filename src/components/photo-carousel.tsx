"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

type Props = {
  images: string[];
  alt: string;
  sizes: string;
  /** Show ‹ › buttons (desktop preview). Swiping always works on touch screens. */
  arrows?: boolean;
  priority?: boolean;
  locale?: Locale;
  className?: string; // size / aspect / rounding of the frame
};

/** A row of photos you can flip through with arrows or a swipe. */
export function PhotoCarousel({ images, alt, sizes, arrows = false, priority = false, locale = DEFAULT_LOCALE, className = "" }: Props) {
  const t = getMessages(locale).photos;
  const [index, setIndex] = useState(0);
  // Mount only photos that are about to be seen, so cards don't download every photo up front.
  const [loadedUpTo, setLoadedUpTo] = useState(arrows ? 1 : 0);
  const touchX = useRef<number | null>(null);
  const last = images.length - 1;

  const go = (next: number) => {
    const i = Math.max(0, Math.min(last, next));
    setIndex(i);
    setLoadedUpTo((n) => Math.max(n, i + 1));
  };

  return (
    <div
      // touch-pan-y: a sideways swipe on the photo flips photos instead of scrolling the card row
      className={`relative overflow-hidden bg-slate-100 ${images.length > 1 ? "touch-pan-y" : ""} ${className}`}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; setLoadedUpTo((n) => Math.max(n, 1)); }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
      }}
    >
      <div
        className="flex h-full transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {images.map((src, i) => (
          <div key={i} className="relative h-full w-full shrink-0">
            {i <= loadedUpTo && (
              <Image
                src={src}
                alt={i === 0 ? alt : t.nth(alt, i + 1)}
                fill
                priority={priority && i === 0}
                sizes={sizes}
                className="object-cover"
              />
            )}
          </div>
        ))}
      </div>

      {images.length > 1 && (
        // On the small card the dots only appear on touch screens, where swiping works.
        <div className={`pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center gap-1.5 ${arrows ? "" : "pointer-fine:hidden"}`}>
          {images.map((_, i) => (
            <span key={i} className={`h-1.5 w-1.5 rounded-full bg-white shadow transition-opacity ${i === index ? "opacity-100" : "opacity-55"}`} />
          ))}
        </div>
      )}

      {arrows && index > 0 && <Arrow side="left" label={t.prev} onClick={() => go(index - 1)} />}
      {arrows && index < last && <Arrow side="right" label={t.next} onClick={() => go(index + 1)} />}
    </div>
  );
}

function Arrow({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(); }}
      className={`absolute top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:scale-105 hover:bg-white ${side === "left" ? "left-3" : "right-3"}`}
    >
      {side === "left" ? <ChevronLeftIcon /> : <ChevronRightIcon />}
    </button>
  );
}
