"use client"; // closing the menus on an outside click, and sorting as soon as an option is picked

import Link from "next/link";
import { useEffect, useRef } from "react";
import { AMENITIES, FURNISHINGS } from "@/domain/listing-features";
import { getMessages, type Locale } from "@/lib/i18n/messages";
import { AREA_RANGES, BEDROOM_OPTIONS, countExtraFilters, NO_EXTRA_FILTERS, searchHref, SORTS, type SearchFilters } from "@/lib/search-params";
import { FilterIcon, SortIcon } from "./icons";

const button =
  "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:border-ink group-open:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden";
const panel =
  "absolute top-full z-20 mt-2 rounded-2xl bg-white shadow-[0_10px_40px_rgba(15,23,42,0.18)] ring-1 ring-black/5";

/**
 * "Bộ lọc" and "Sắp xếp", under the search bar and inside its <form>: their fields are
 * submitted together with ward, type and price. <details> keeps them working without JS.
 */
export function SearchTools({ current = {}, locale }: { current?: Partial<SearchFilters>; locale: Locale }) {
  const m = getMessages(locale);
  const t = m.search;
  const root = useRef<HTMLDivElement>(null);
  const sortTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const extra = countExtraFilters(current);

  useEffect(() => {
    const openMenus = () => root.current?.querySelectorAll<HTMLDetailsElement>("details[open]") ?? [];
    const onPointer = (e: PointerEvent) => {
      for (const d of openMenus()) if (!d.contains(e.target as Node)) d.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      for (const d of openMenus()) {
        d.open = false;
        d.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div ref={root} className="relative mt-3 flex flex-wrap justify-center gap-2">
      <details name="search-tools" className="group">
        <summary className={button}>
          <FilterIcon />
          {t.filters}
          {extra > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-semibold text-white">{extra}</span>}
        </summary>
        <div className={`${panel} inset-x-0 space-y-5 p-5 sm:p-6`}>
          <Choices legend={t.chipBedrooms}>
            <Pill name="phong" value="" checked={!current.minBedrooms}>{t.anyBedrooms}</Pill>
            {BEDROOM_OPTIONS.map((b) => (
              <Pill key={b.value} name="phong" value={b.value} checked={current.minBedrooms === Number(b.value)}>{b.value}+</Pill>
            ))}
          </Choices>
          <Choices legend={m.detail.area}>
            <Pill name="dien-tich" value="" checked={!current.areaRange}>{t.anyBedrooms}</Pill>
            {AREA_RANGES.map((r) => (
              <Pill key={r.value} name="dien-tich" value={r.value} checked={current.areaRange === r.value}>{t.areaRanges[r.value]}</Pill>
            ))}
          </Choices>
          <Choices legend={m.detail.furnishing}>
            <Pill name="noi-that" value="" checked={!current.furnishing}>{t.anyBedrooms}</Pill>
            {FURNISHINGS.map((f) => (
              <Pill key={f} name="noi-that" value={f} checked={current.furnishing === f}>{m.detail.furnishings[f]}</Pill>
            ))}
          </Choices>
          <Choices legend={m.detail.amenitiesTitle}>
            {AMENITIES.map((a) => (
              <Pill key={a} type="checkbox" name="tien-ich" value={a} checked={current.amenities?.includes(a) ?? false}>{m.detail.amenities[a]}</Pill>
            ))}
          </Choices>
          <label className="block text-sm font-semibold">
            {t.moveInBy}
            <input type="date" name="don-vao" defaultValue={current.availableBy} className="mt-2 block min-h-11 rounded-full border border-line px-4 font-normal" />
          </label>
          <div className="flex items-center justify-between border-t border-line pt-4">
            {extra > 0 ? (
              <Link href={searchHref({ ...current, ...NO_EXTRA_FILTERS, page: 1 })} rel="nofollow" className="text-sm font-semibold underline hover:text-brand">{t.clear}</Link>
            ) : <span />}
            <button type="submit" className="min-h-11 rounded-full bg-brand px-6 font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              {t.apply}
            </button>
          </div>
        </div>
      </details>

      <details name="search-tools" className="group relative">
        <summary className={button}>
          <SortIcon />
          {/* Phones: only the choice, so both buttons fit on one line */}
          <span><span className="sr-only sm:not-sr-only">{t.sort}: </span>{t.sorts[current.sort ?? "newest"]}</span>
        </summary>
        <fieldset
          className={`${panel} right-0 w-60 py-2`}
          // Mouse / touch: sort right away. Arrow keys also change a radio, so keyboard users confirm with Enter.
          onClick={(e) => {
            if (e.detail > 0 && e.target instanceof HTMLElement && e.target.closest("label")) {
              const { form } = e.currentTarget;
              // Wait until the new radio is selected. One click fires twice (label, then its input): submit once.
              clearTimeout(sortTimer.current);
              sortTimer.current = setTimeout(() => form?.requestSubmit());
            }
          }}
        >
          <legend className="sr-only">{t.sort}</legend>
          {(["newest", ...SORTS] as const).map((s) => (
            <label key={s} className="flex min-h-11 cursor-pointer items-center gap-3 px-5 text-[15px] hover:bg-slate-50 has-checked:font-semibold">
              <input type="radio" name="sap-xep" value={s === "newest" ? "" : s} defaultChecked={(current.sort ?? "newest") === s} className="accent-brand" />
              {t.sorts[s]}
            </label>
          ))}
        </fieldset>
      </details>
    </div>
  );
}

function Choices({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/** A radio or checkbox that looks like the filter chips on the results page. */
function Pill({ type = "radio", name, value, checked, children }: {
  type?: "radio" | "checkbox"; name: string; value: string; checked: boolean; children: React.ReactNode;
}) {
  return (
    <label className="cursor-pointer rounded-full border border-line px-3.5 py-1.5 text-sm transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
      <input type={type} name={name} value={value} defaultChecked={checked} className="sr-only" />
      {children}
    </label>
  );
}
