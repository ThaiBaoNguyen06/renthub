"use client";

import { useActionState } from "react";
import { AmenityFields, Field, RentalTermsFields } from "@/components/rental-terms-fields";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";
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

        <RentalTermsFields values={values} errors={state.errors} />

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

        <AmenityFields values={values} errors={state.errors} />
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
