"use client";

import { useState } from "react";
import { HeartIcon } from "./icons";

// shortcut: local state only. Real saving needs login + saved_listings (build-guide step 13).
/** `overlay`: on top of a photo (transparent until saved). `plain`: on a white background. */
export function SaveButton({ title, variant = "overlay" }: { title: string; variant?: "overlay" | "plain" }) {
  const [saved, setSaved] = useState(false);
  const idle = variant === "overlay" ? "text-transparent" : "text-ink hover:bg-slate-100";
  return (
    <button
      type="button"
      onClick={() => setSaved((s) => !s)}
      aria-pressed={saved}
      aria-label={saved ? `Bỏ lưu ${title}` : `Lưu ${title}`}
      className={`grid h-11 w-11 place-items-center rounded-full transition-transform active:scale-90 ${saved ? "text-rose-500" : idle}`}
    >
      <HeartIcon filled={saved} outline={variant === "plain"} className={`h-6 w-6 ${variant === "overlay" ? "drop-shadow" : ""}`} />
    </button>
  );
}
