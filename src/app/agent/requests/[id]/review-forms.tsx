"use client";

import { useActionState } from "react";
import type { FormState } from "../actions";

type FormAction = (prev: FormState, formData: FormData) => Promise<FormState>;

/** Textarea + button for "request changes" / "reject": a reason is required. */
export function ReasonForm({ action, label, placeholder, danger, autoFocus }: {
  action: FormAction; label: string; placeholder: string; danger?: boolean; autoFocus?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="rounded border border-line p-4">
      <label className="block">
        <span className="text-sm font-semibold">{label}</span>
        <textarea name="reason" autoFocus={autoFocus} rows={3} required minLength={5} placeholder={placeholder} className="mt-1 w-full rounded border border-line px-3 py-2 text-sm" />
      </label>
      {state.error && <p role="alert" className="mt-1 text-sm text-red-600">{state.error}</p>}
      <button
        disabled={pending}
        className={`mt-2 rounded px-4 py-2 text-sm font-semibold disabled:opacity-50 ${danger ? "border border-red-200 text-red-700 hover:bg-red-50" : "bg-amber-500 text-white hover:bg-amber-600"}`}
      >
        {pending ? "Đang gửi..." : label}
      </button>
    </form>
  );
}

/** Internal notes, only for the assigned Agent. */
export function NotesForm({ action, defaultValue }: { action: FormAction; defaultValue: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="rounded border border-line p-4">
      <label className="block">
        <span className="text-sm font-semibold">Ghi chú nội bộ</span>
        <span className="block text-xs text-ink-muted">Chỉ bạn thấy. Không hiển thị cho chủ nhà hay trên tin đăng.</span>
        <textarea name="agentNotes" rows={4} defaultValue={defaultValue} className="mt-1 w-full rounded border border-line px-3 py-2 text-sm" />
      </label>
      {state.error && <p role="alert" className="mt-1 text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="mt-1 text-sm text-green-700">{state.success}</p>}
      <button disabled={pending} className="mt-2 rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
        {pending ? "Đang lưu..." : "Lưu ghi chú"}
      </button>
    </form>
  );
}
