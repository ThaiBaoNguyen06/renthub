"use client";

import { useActionState } from "react";
import { AMENITIES, FURNISHINGS } from "@/domain/listing-features";
import { AMENITY_LABEL, FURNISHING_LABEL, PROPERTY_TYPE_LABEL } from "@/lib/labels";
import type { ListingFormState } from "../actions";

type Props = {
  action: (prev: ListingFormState, formData: FormData) => Promise<ListingFormState>;
  wards: { id: number; name: string }[];
  initial: Record<string, string>;
  editable: boolean;
};

const input = "mt-1 w-full rounded border border-line px-3 py-2 disabled:bg-slate-50 disabled:text-ink-muted";

export function ListingForm({ action, wards, initial, editable }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? initial;
  const err = (f: string) => state.errors?.[f]?.[0];
  const ticked = new Set((values.amenities ?? "").split(",").filter(Boolean));

  return (
    <form action={formAction} className="space-y-5">
      {state.message && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{state.message}</p>}

      <fieldset disabled={!editable} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Loại nhà" error={err("propertyType")}>
            <select name="propertyType" defaultValue={values.propertyType} className={input}>
              {Object.entries(PROPERTY_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Phường" error={err("wardId")}>
            <select name="wardId" defaultValue={values.wardId} className={input}>
              {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Tiêu đề" error={err("title")}>
          <input name="title" defaultValue={values.title} className={input} />
        </Field>

        <Field label="Tên đường (công khai, không ghi số nhà)" error={err("street")}>
          <input name="street" defaultValue={values.street} placeholder="VD: Nguyễn Lương Bằng" className={input} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Giá thuê mỗi tháng (₫)" error={err("monthlyPrice")}>
            <input name="monthlyPrice" inputMode="numeric" defaultValue={values.monthlyPrice} className={input} />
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

        <Field label="Mô tả (công khai)" error={err("description")}>
          <textarea name="description" rows={7} defaultValue={values.description} className={input} />
        </Field>

        <fieldset className="rounded border border-line p-4">
          <legend className="px-1 font-semibold">Điều kiện thuê <span className="text-sm font-normal text-ink-muted">(không bắt buộc)</span></legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Tiền cọc (số tháng)" error={err("depositMonths")}>
              <input name="depositMonths" type="number" min={0} max={12} defaultValue={values.depositMonths} className={input} />
            </Field>
            <Field label="Thời hạn thuê tối thiểu (tháng)" error={err("minLeaseMonths")}>
              <input name="minLeaseMonths" type="number" min={1} max={60} defaultValue={values.minLeaseMonths} className={input} />
            </Field>
            <Field label="Nội thất" error={err("furnishing")}>
              <select name="furnishing" defaultValue={values.furnishing} className={input}>
                <option value="">Chưa chọn</option>
                {FURNISHINGS.map((f) => <option key={f} value={f}>{FURNISHING_LABEL[f]}</option>)}
              </select>
            </Field>
            <Field label="Ngày dọn vào" error={err("availableFrom")}>
              <input name="availableFrom" type="date" defaultValue={values.availableFrom} className={input} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded border border-line p-4">
          <legend className="px-1 font-semibold">Chi phí <span className="text-sm font-normal text-ink-muted">(không bắt buộc)</span></legend>
          <p className="mb-4 text-sm text-ink-muted">Để trống nếu chưa rõ (tin sẽ ghi “Hỏi môi giới”). Ghi 0 nếu không thu thêm.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Phí quản lý mỗi tháng, cả căn (₫)" error={err("managementFee")}>
              <input name="managementFee" inputMode="numeric" defaultValue={values.managementFee} placeholder="VD: 1.200.000" className={input} />
            </Field>
            <Field label="Giá điện mỗi kWh (₫)" error={err("electricityPrice")}>
              <input name="electricityPrice" inputMode="numeric" defaultValue={values.electricityPrice} placeholder="VD: 3.500" className={input} />
            </Field>
            <Field label="Giá nước (₫)" error={err("waterPrice")}>
              <input name="waterPrice" inputMode="numeric" defaultValue={values.waterPrice} placeholder="VD: 20.000" className={input} />
            </Field>
            <Field label="Nước tính theo" error={err("waterUnit")}>
              <select name="waterUnit" defaultValue={values.waterUnit} className={input}>
                <option value="m3">Khối (m³)</option>
                <option value="person">Người mỗi tháng</option>
              </select>
            </Field>
          </div>
        </fieldset>

        <fieldset className="rounded border border-line p-4">
          <legend className="px-1 font-semibold">Tiện ích</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            {AMENITIES.map((a) => (
              <label key={a} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="amenities" value={a} defaultChecked={ticked.has(a)} className="h-4 w-4" />
                {AMENITY_LABEL[a]}
              </label>
            ))}
          </div>
          {err("amenities") && <p className="mt-2 text-sm text-red-600">{err("amenities")}</p>}
        </fieldset>
      </fieldset>

      {editable && (
        <div className="flex items-center gap-3">
          <button disabled={pending} className="rounded bg-brand px-5 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
            {pending ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
          {state.success && !pending && <p role="status" className="text-sm text-green-700">{state.success}</p>}
        </div>
      )}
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
