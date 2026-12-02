"use client";

import { useActionState } from "react";
import type { CommissionState } from "./actions";

export function CommissionForm({ action, amount, title }: {
  action: (prev: CommissionState, formData: FormData) => Promise<CommissionState>; amount: number | null; title: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction}>
      <div className="flex items-center gap-2">
        <input
          name="commissionAmount"
          inputMode="numeric"
          aria-label={`Hoa hồng (₫) của ${title}`}
          aria-invalid={state.error ? true : undefined}
          defaultValue={state.error ? state.value : amount?.toLocaleString("vi-VN")}
          placeholder="Chưa điền"
          className="w-36 rounded-full border border-line px-4 py-2 text-right font-semibold tabular-nums placeholder:font-normal"
        />
        <span className="text-sm text-ink-muted">₫</span>
        <button disabled={pending} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-ink disabled:opacity-50">
          {pending ? "Đang lưu..." : "Lưu"}
        </button>
      </div>
      {state.error && <p role="alert" className="mt-1 text-sm text-red-600">{state.error}</p>}
      {state.success && !pending && <p role="status" className="mt-1 text-sm text-green-700">{state.success}</p>}
    </form>
  );
}
