"use client";

import { useEffect, useRef } from "react";

/** For a button with a dropdown: closes it on a click outside or Escape (focus goes back to the button). */
export function useDismiss<T extends HTMLElement>(open: boolean, close: () => void) {
  const root = useRef<T>(null);
  const onClose = useRef(close);
  useEffect(() => { onClose.current = close; });

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) onClose.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose.current();
      root.current?.querySelector<HTMLButtonElement>("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return root;
}
