"use client";

import { useActionState } from "react";
import type { PriceState } from "../listings/actions";

export function PriceForm({ action, price, title }: {
  action: (prev: PriceState, formData: FormData) => Promise<PriceState>; price: number; title: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction}>
      <div className="flex items-center gap-2">
        <input
          name="monthlyPrice"
          inputMode="numeric"
          required
          aria-label={`Giá thuê mỗi tháng (₫) của ${title}`}
          aria-invalid={state.error ? true : undefined}
          defaultValue={state.error ? state.value : price.toLocaleString("vi-VN")}
          className="w-36 rounded-full border border-line px-4 py-2 text-right font-semibold tabular-nums"
        />
        <span className="text-sm text-ink-muted">₫/tháng</span>
        <button disabled={pending} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
          {pending ? "Đang lưu..." : "Lưu"}
        </button>
      </div>
      {state.error && <p role="alert" className="mt-1 text-sm text-red-600">{state.error}</p>}
      {state.success && !pending && <p role="status" className="mt-1 text-sm text-green-700">{state.success}</p>}
    </form>
  );
}
