"use client";

import { useState } from "react";

/** Long text shows its first lines with a "Show more" toggle; short text shows in full. */
export function ExpandableText({ text, more, less, limit = 420 }: { text: string; more: string; less: string; limit?: number }) {
  const [open, setOpen] = useState(false);
  const long = text.length > limit;
  return (
    <div>
      <p className={`whitespace-pre-line text-[15px] leading-relaxed text-slate-700 ${long && !open ? "line-clamp-6" : ""}`}>{text}</p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="mt-3 text-[15px] font-semibold text-ink underline underline-offset-2"
        >
          {open ? less : `${more} ›`}
        </button>
      )}
    </div>
  );
}
