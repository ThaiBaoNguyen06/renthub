"use client";

import { useActionState } from "react";
import { REPORT_REASONS } from "@/domain/report";
import { REPORT_REASON_LABEL } from "@/lib/labels";
import type { ReportFormState } from "./actions";

type FormAction = (prev: ReportFormState, formData: FormData) => Promise<ReportFormState>;

export function ReportForm({ action }: { action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, {});
  const field = "mt-1 w-full rounded border border-line px-3 py-2 focus:border-ink focus:outline-none";

  return (
    <form action={formAction} className="mt-4 max-w-xl space-y-4" noValidate>
      <label className="block">
        <span className="text-sm font-medium">Lý do</span>
        {/* key: React resets the form after an action; remount so the chosen reason is kept on errors. */}
        <select key={state.values?.reason} name="reason" defaultValue={state.values?.reason ?? ""} aria-invalid={!!state.errors?.reason} className={field}>
          <option value="" disabled>Chọn lý do</option>
          {REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_LABEL[r]}</option>)}
        </select>
        {state.errors?.reason && <span role="alert" className="text-sm text-red-600">{state.errors.reason[0]}</span>}
      </label>
      <label className="block">
        <span className="text-sm font-medium">Mô tả</span>
        <textarea
          name="message"
          rows={5}
          maxLength={1000}
          defaultValue={state.values?.message}
          placeholder="Chuyện gì đã xảy ra?"
          aria-invalid={!!state.errors?.message}
          className={field}
        />
        {state.errors?.message && <span role="alert" className="text-sm text-red-600">{state.errors.message[0]}</span>}
      </label>
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      {state.success && <p role="status" className="text-sm text-green-700">Đã gửi báo cáo cho quản trị viên. Cảm ơn bạn.</p>}
      <button disabled={pending} className="rounded bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {pending ? "Đang gửi..." : "Gửi báo cáo"}
      </button>
      <p className="text-xs text-ink-muted">Chỉ quản trị viên RentHub đọc được báo cáo này. Môi giới và chủ nhà không xem được.</p>
    </form>
  );
}
