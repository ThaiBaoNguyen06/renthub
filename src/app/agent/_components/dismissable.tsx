"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Closes (goes to `closeHref`) on a click outside or Esc, unless something inside is being edited. */
export function Dismissable({ closeHref, children }: { closeHref: string; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    root.current?.scrollIntoView({ block: "nearest" });
  }, []);

  useEffect(() => {
    let pressedInside = false; // selecting text and releasing outside is not a click outside
    const close = () => {
      const el = root.current;
      if (!el || el.querySelector("[data-editing]")) return;
      if ([...el.querySelectorAll("textarea")].some((t) => t.value !== t.defaultValue)) return;
      router.replace(closeHref, { scroll: false });
    };
    const onPointer = (e: PointerEvent) => { pressedInside = !!root.current?.contains(e.target as Node); };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element;
      // Links and buttons elsewhere do their own thing (e.g. open another request).
      if (pressedInside || root.current?.contains(target) || target.closest("a, button, input, select, textarea, label")) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [closeHref, router]);

  return <div ref={root} className="scroll-mt-32">{children}</div>;
}
