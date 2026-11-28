"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

/**
 * Listing page photos: one big photo with ‹ › arrows and a counter,
 * thumbnails underneath on larger screens, swipe on phones.
 */
export function DetailGallery({ images, alt }: { images: string[]; alt: string }) {
  const [index, setIndex] = useState(0);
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
          alt={index === 0 ? alt : `${alt} – ảnh ${index + 1}`}
          fill
          priority={index === 0}
          sizes="(min-width: 1024px) 58vw, 100vw"
          className="object-cover"
        />

        <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
          {index + 1} / {images.length}
        </span>

        {index > 0 && <Arrow side="left" onClick={() => go(index - 1)} />}
        {index < last && <Arrow side="right" onClick={() => go(index + 1)} />}
      </div>

      {/* Thumbnails: tablet and up (phones swipe instead) */}
      <ul className="mt-3 hidden grid-cols-5 gap-3 sm:grid">
        {images.map((src, i) => (
          <li key={src + i}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-label={`Xem ảnh ${i + 1}`}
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

function Arrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={side === "left" ? "Ảnh trước" : "Ảnh tiếp"}
      onClick={onClick}
      className={`absolute top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:scale-105 hover:bg-white ${
        side === "left" ? "left-4" : "right-4"
      }`}
    >
      {side === "left" ? <ChevronLeftIcon /> : <ChevronRightIcon />}
    </button>
  );
}
