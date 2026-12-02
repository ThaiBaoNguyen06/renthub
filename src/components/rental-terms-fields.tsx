// Rental terms and amenities, shared by the Host's request form and the Agent's listing form.
import { AMENITIES, FURNISHINGS } from "@/domain/listing-features";
import { AMENITY_LABEL, FURNISHING_LABEL } from "@/lib/labels";

type Props = {
  values: Record<string, string>; // amenities: ticked keys joined with ","
  errors?: Partial<Record<string, string[]>>;
};

const input = "mt-1 w-full rounded border border-line px-3 py-2 disabled:bg-slate-50 disabled:text-ink-muted";

export function RentalTermsFields({ values, errors }: Props) {
  const err = (f: string) => errors?.[f]?.[0];
  return (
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
  );
}

export function AmenityFields({ values, errors }: Props) {
  const ticked = new Set((values.amenities ?? "").split(",").filter(Boolean));
  const error = errors?.amenities?.[0];
  return (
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
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </fieldset>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  );
}
