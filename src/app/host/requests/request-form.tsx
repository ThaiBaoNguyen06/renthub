"use client";

import Link from "next/link";
import { useActionState } from "react";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";
import type { RequestFormState } from "./actions";

type Props = {
  action: (prev: RequestFormState, formData: FormData) => Promise<RequestFormState>;
  wards: { id: number; name: string }[];
  initial?: Record<string, string>;
  submitLabel: string;
  cancelHref: string;
};

const input = "mt-1 w-full rounded border border-line px-3 py-2";

export function RequestForm({ action, wards, initial = {}, submitLabel, cancelHref }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? initial;
  const err = (f: string) => state.errors?.[f]?.[0];

  return (
    <form action={formAction} className="mt-6 max-w-2xl space-y-5">
      {state.message && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{state.message}</p>}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Loại nhà" error={err("propertyType")}>
          <select name="propertyType" defaultValue={values.propertyType ?? ""} className={input}>
            <option value="" disabled>Chọn loại nhà</option>
            {Object.entries(PROPERTY_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Phường" error={err("wardId")}>
          <select name="wardId" defaultValue={values.wardId ?? ""} className={input}>
            <option value="" disabled>Chọn phường</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </Field>
      </div>

      <Field label="Tiêu đề" error={err("title")}>
        <input name="title" defaultValue={values.title} placeholder="VD: Căn hộ 2 phòng ngủ gần Lotte Mart" className={input} />
      </Field>

      <Field label="Địa chỉ (số nhà, tên đường) – chỉ môi giới thấy" error={err("addressLine")}>
        <input name="addressLine" defaultValue={values.addressLine} className={input} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Giá thuê mỗi tháng (₫)" error={err("monthlyPrice")}>
          <input name="monthlyPrice" inputMode="numeric" defaultValue={values.monthlyPrice} placeholder="15.000.000" className={input} />
        </Field>
        <Field label="Diện tích (m²)" error={err("areaSqm")}>
          <input name="areaSqm" type="number" min={0} defaultValue={values.areaSqm} className={input} />
        </Field>
        <Field label="Phòng ngủ" error={err("bedrooms")}>
          <input name="bedrooms" type="number" min={0} defaultValue={values.bedrooms} className={input} />
        </Field>
        <Field label="Phòng tắm" error={err("bathrooms")}>
          <input name="bathrooms" type="number" min={0} defaultValue={values.bathrooms} className={input} />
        </Field>
      </div>

      <Field label="Mô tả" error={err("description")}>
        <textarea name="description" rows={5} defaultValue={values.description} className={input} />
      </Field>

      <Field label="Ghi chú cho môi giới (không công khai)" error={err("hostNotes")}>
        <textarea name="hostNotes" rows={3} defaultValue={values.hostNotes} className={input} />
      </Field>

      <div className="flex gap-3">
        <button disabled={pending} className="rounded bg-brand px-5 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
          {pending ? "Đang lưu..." : submitLabel}
        </button>
        <Link href={cancelHref} className="rounded border border-line px-5 py-2 font-medium hover:bg-slate-50">Quay lại</Link>
      </div>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  );
}
