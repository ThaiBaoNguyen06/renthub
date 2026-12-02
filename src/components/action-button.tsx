"use client";

import { useActionState } from "react";

export type ActionState = { message?: string };
export type BoundAction = (prev: ActionState) => Promise<ActionState>;

const STYLES = {
  primary: "rounded bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50",
  danger: "rounded border border-red-200 px-4 py-2 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50",
  plain: "rounded border border-line px-4 py-2 font-medium hover:bg-slate-50 disabled:opacity-50",
};

/** One button that runs a Server Action and shows its error message. */
export function ActionButton({ action, label, variant = "plain", confirmText, className }: {
  action: BoundAction; label: string; variant?: keyof typeof STYLES; confirmText?: string;
  className?: string; // replaces the variant's look
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} onSubmit={(e) => { if (confirmText && !confirm(confirmText)) e.preventDefault(); }}>
      <button disabled={pending} className={className ?? STYLES[variant]}>{pending ? "Đang xử lý..." : label}</button>
      {state.message && <p role="alert" className="mt-1 text-sm text-red-600">{state.message}</p>}
    </form>
  );
}
