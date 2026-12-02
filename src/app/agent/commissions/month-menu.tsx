"use client"; // closing the list on an outside click, Escape or a choice

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CalendarIcon, ChevronRightIcon } from "@/components/icons";

type Option = { href: string; label: string; selected: boolean };

/** One button showing the chosen month; clicking it opens the list. */
export function MonthMenu({ options }: { options: Option[] }) {
  const root = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (root.current?.open && !root.current.contains(e.target as Node)) root.current.open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !root.current?.open) return;
      root.current.open = false;
      root.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={root} className="group relative mb-4 w-fit">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium hover:border-ink group-open:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
        <CalendarIcon className="h-5 w-5 text-brand" />
        <span className="sr-only">Chọn tháng:</span>
        {options.find((o) => o.selected)?.label}
        <ChevronRightIcon className="h-4 w-4 rotate-90 transition-transform group-open:-rotate-90" />
      </summary>
      <ul className="absolute left-0 top-full z-20 mt-2 max-h-80 w-56 overflow-y-auto rounded-2xl bg-white p-2 shadow-[0_10px_40px_rgba(15,23,42,0.18)] ring-1 ring-black/5">
        {options.map((o) => (
          <li key={o.href}>
            <Link
              href={o.href}
              scroll={false}
              aria-current={o.selected ? "true" : undefined}
              onClick={() => { if (root.current) root.current.open = false; }}
              className={`flex min-h-11 items-center rounded-xl px-3 text-sm ${o.selected ? "bg-brand-soft font-semibold text-brand" : "hover:bg-slate-50"}`}
            >
              {o.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
