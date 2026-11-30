"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { HeartIcon } from "./icons";
import { useSaved } from "./saved-provider";

/** `overlay`: on top of a photo (transparent until saved). `plain`: on a white background. */
export function SaveButton({ listingId, title, variant = "overlay" }: {
  listingId: string; title: string; variant?: "overlay" | "plain";
}) {
  const { isSaved, toggle } = useSaved();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);
  const saved = isSaved(listingId);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  function onClick(e: React.MouseEvent) {
    e.preventDefault(); // the button sits inside card links
    e.stopPropagation();
    startTransition(async () => {
      const result = await toggle(listingId);
      if (result.ok) {
        if (pathname.startsWith("/account/saved")) router.refresh();
        return;
      }
      if (result.reason === "login") router.push(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
      else if (result.reason === "role") setNotice("Chỉ tài khoản người thuê mới lưu được tin");
      else setNotice(result.message ?? "Không lưu được, vui lòng thử lại");
    });
  }

  const idle = variant === "overlay" ? "text-transparent" : "text-ink hover:bg-slate-100";
  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        aria-pressed={saved}
        aria-label={saved ? `Bỏ lưu ${title}` : `Lưu ${title}`}
        className={`grid h-11 w-11 place-items-center rounded-full transition-transform active:scale-90 ${saved ? "text-rose-500" : idle}`}
      >
        <HeartIcon filled={saved} outline={variant === "plain"} className={`h-6 w-6 ${variant === "overlay" ? "drop-shadow" : ""}`} />
      </button>
      {notice && (
        <span role="status" className="absolute right-0 top-12 z-10 w-56 rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg">
          {notice}
        </span>
      )}
    </span>
  );
}
