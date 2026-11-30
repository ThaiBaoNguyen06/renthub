"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSavedIdsAction, toggleSaveAction, type SaveResult } from "@/app/saved-actions";

// Public pages are cached and identical for everyone, so they render every heart empty.
// This provider asks the server once (per full page load) which listings the visitor saved,
// and every SaveButton reads from it. The layout keeps it alive across client navigations.

type SavedContext = {
  isSaved: (id: string) => boolean;
  toggle: (id: string) => Promise<SaveResult>;
};

const Ctx = createContext<SavedContext | null>(null);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let cancelled = false;
    getSavedIdsAction()
      .then((list) => { if (!cancelled) setIds(new Set(list)); })
      .catch(() => {}); // offline or logged out: hearts simply stay empty
    return () => { cancelled = true; };
  }, []);

  const toggle = useCallback(async (id: string) => {
    const save = !ids.has(id);
    const apply = (on: boolean) => setIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
    apply(save); // optimistic: the heart reacts instantly
    const result = await toggleSaveAction(id, save).catch((): SaveResult => ({ ok: false, reason: "error" }));
    if (!result.ok) apply(!save); // roll back
    return result;
  }, [ids]);

  return <Ctx.Provider value={{ isSaved: (id) => ids.has(id), toggle }}>{children}</Ctx.Provider>;
}

export function useSaved() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSaved must be used inside <SavedProvider>");
  return ctx;
}
