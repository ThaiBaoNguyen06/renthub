"use client";

import { startTransition, useActionState } from "react";

export type AdminState = { message?: string; success?: string };
export type AdminAction = (prev: AdminState, formData: FormData) => Promise<AdminState>;

const BUTTON = {
  primary: "bg-brand font-semibold text-white hover:bg-brand-hover",
  danger: "border border-red-200 font-medium text-red-700 hover:bg-red-50",
  plain: "border border-line font-medium hover:bg-slate-50",
};

/**
 * Fields + one button + the result. Submitted through onSubmit, because a form `action` empties
 * the fields afterwards, also when the server refuses. Without children only the result stays,
 * so a message survives the fields going away (e.g. after a handover).
 */
export function AdminForm({ action, submitLabel, variant = "plain", confirmText, children }: {
  action: AdminAction; submitLabel: string; variant?: keyof typeof BUTTON; confirmText?: string; children?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (confirmText && !confirm(confirmText)) return;
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {children && (
        <>
          {children}
          <button disabled={pending} className={`min-h-11 rounded px-4 text-sm disabled:opacity-50 ${BUTTON[variant]}`}>
            {pending ? "Đang xử lý..." : submitLabel}
          </button>
        </>
      )}
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      {state.success && <p role="status" className="text-sm text-green-700">{state.success}</p>}
    </form>
  );
}
