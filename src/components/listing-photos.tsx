"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { DetailGallery } from "./detail-gallery";
import { GridIcon, XIcon } from "./icons";

/**
 * Listing page photos.
 * Phones: swipeable gallery. Tablet and up: one big photo + up to 4 small ones;
 * any photo (or "Show all") opens every photo in a full-screen viewer.
 */
export function ListingPhotos({ images, alt, locale = DEFAULT_LOCALE }: { images: string[]; alt: string; locale?: Locale }) {
  const t = getMessages(locale).photos;
  const dialog = useRef<HTMLDialogElement>(null);
  const [start, setStart] = useState<number | null>(null);

  function open(i: number) {
    setStart(i);
    dialog.current?.showModal();
  }

  // Next keeps a page you leave alive but hidden (cacheComponents → React <Activity>), and hiding it
  // drops the viewer out of the modal layer while it stays "open": after Back/Forward it would sit
  // inside the page. Activity runs effect cleanups when it hides the page, so close the viewer then.
  useEffect(() => {
    const el = dialog.current;
    return () => el?.close();
  }, []);

  const small = images.length >= 5 ? images.slice(1, 5) : images.length >= 3 ? images.slice(1, 3) : [];
  const cols = small.length === 4 ? "grid-cols-[2fr_1fr_1fr]" : small.length === 2 ? "grid-cols-[2fr_1fr]" : "grid-cols-1";

  return (
    <>
      <div className="md:hidden">
        <DetailGallery images={images} alt={alt} locale={locale} />
      </div>

      <div className={`relative hidden h-[420px] grid-rows-2 gap-2 overflow-hidden rounded-3xl md:grid lg:h-[480px] ${cols}`}>
        <Tile src={images[0]} alt={alt} label={t.view(1)} onClick={() => open(0)} className="row-span-2" priority sizes="(min-width: 1280px) 800px, 60vw" />
        {small.map((src, i) => (
          <Tile key={src + i} src={src} alt="" label={t.view(i + 2)} onClick={() => open(i + 1)} sizes="(min-width: 1280px) 400px, 30vw" />
        ))}
        {images.length > 1 && (
          <button
            type="button"
            onClick={() => open(0)}
            className="absolute bottom-4 right-4 flex items-center gap-2 rounded-lg border border-ink bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm transition-colors hover:bg-slate-50"
          >
            <GridIcon className="h-4 w-4" />
            {t.showAll(images.length)}
          </button>
        )}
      </div>

      <dialog
        ref={dialog}
        onClose={() => setStart(null)}
        aria-label={alt}
        // Only ever shown as a modal: an open-but-not-modal dialog would render inside the page.
        className="m-0 h-dvh max-h-none w-full max-w-none bg-white p-0 backdrop:bg-black/60 [&:not(:modal)]:hidden"
      >
        <div className="sticky top-0 z-10 flex justify-end bg-white/95 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={t.close}
            className="grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-slate-100"
          >
            <XIcon />
          </button>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-10 sm:px-6">
          {start !== null && <DetailGallery key={start} images={images} alt={alt} locale={locale} initialIndex={start} priority={false} />}
        </div>
      </dialog>
    </>
  );
}

function Tile({ src, alt, label, onClick, className = "", priority = false, sizes }: {
  src: string; alt: string; label: string; onClick: () => void; className?: string; priority?: boolean; sizes: string;
}) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={`group relative overflow-hidden bg-slate-100 ${className}`}>
      <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-cover transition duration-300 group-hover:brightness-90" />
    </button>
  );
}
