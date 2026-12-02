"use client";

import { useActionState, useRef } from "react";
import { offerAmount } from "@/domain/commission";
import type { ClaimState } from "../requests/actions";

/** Claim a request and write down the agreed commission (optional, can be changed later). Starts with the Host's offer. */
export function ClaimForm({ action, monthlyPrice, offerPercent, label, autoFocus }: {
  action: (prev: ClaimState, formData: FormData) => Promise<ClaimState>; monthlyPrice: number; offerPercent: number | null; label: string; autoFocus?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const input = useRef<HTMLInputElement>(null);
  const fill = (months: number) => {
    if (input.current) input.current.value = Math.round(monthlyPrice * months).toLocaleString("vi-VN");
  };
  const offer = offerPercent != null ? offerAmount(monthlyPrice, offerPercent).toLocaleString("vi-VN") : undefined;
  const quick = "rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink";

  return (
    <form action={formAction} className="rounded border border-line p-4">
      <label className="block">
        <span className="text-sm font-semibold">Hoa hồng của bạn (₫)</span>
        <span className="block text-xs text-ink-muted">Chỉ bạn thấy. Có thể để trống và điền sau ở trang Hoa hồng.</span>
        {offer && <span className="mt-1 block text-xs">Chủ nhà đề xuất {offerPercent}% một tháng thuê: {offer} ₫</span>}
        <input
          ref={input}
          name="commissionAmount"
          inputMode="numeric"
          autoFocus={autoFocus}
          defaultValue={state.value ?? offer}
          placeholder="VD: 7.500.000"
          className="mt-1 w-full rounded border border-line px-3 py-2 tabular-nums"
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => fill(0.5)} className={quick}>Nửa tháng thuê</button>
        <button type="button" onClick={() => fill(1)} className={quick}>1 tháng thuê</button>
      </div>
      {state.error && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className="mt-4 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {pending ? "Đang xử lý..." : label}
      </button>
      <p className="mt-2 text-xs text-ink-muted">Bạn sẽ phụ trách hồ sơ này và thấy liên hệ của chủ nhà.</p>
    </form>
  );
}
