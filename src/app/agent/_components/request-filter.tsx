import { SearchIcon } from "@/components/icons";
import type { RequestStatus } from "@/domain/property-request";
import { REQUEST_STATUS_LABEL } from "@/lib/labels";

export type Filter = { wardId?: number; status?: RequestStatus; q: string };

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** ?phuong=<id>&trang-thai=<status>&q=<text>; anything unknown is ignored. */
export function parseFilter(params: Record<string, string | string[] | undefined>): Filter {
  const status = one(params["trang-thai"]);
  return {
    wardId: Number(one(params.phuong)) || undefined,
    status: Object.hasOwn(REQUEST_STATUS_LABEL, status) ? (status as RequestStatus) : undefined,
    q: one(params.q).trim(),
  };
}

export function filterQuery(f: Filter) {
  const p = new URLSearchParams();
  if (f.wardId) p.set("phuong", String(f.wardId));
  if (f.status) p.set("trang-thai", f.status);
  if (f.q) p.set("q", f.q);
  return p;
}

/** Same pill as the homepage search: a plain GET form, results on /agent/requests. */
export function RequestFilter({ wards, current }: { wards: { id: number; name: string }[]; current?: Filter }) {
  const control = "w-full appearance-none bg-transparent text-sm text-ink-muted outline-none";
  const field = "flex-1 rounded-full px-5 py-2 transition-colors focus-within:bg-slate-100 hover:bg-slate-50";
  return (
    <form action="/agent/requests" role="search" className="mx-auto mb-8 flex w-full max-w-3xl flex-col gap-1 rounded-3xl border border-line bg-white p-2 shadow-pill sm:flex-row sm:items-center sm:rounded-full">
      <label className={field}>
        <span className="block text-xs font-semibold">Khu vực</span>
        <select name="phuong" defaultValue={current?.wardId ?? ""} className={control}>
          <option value="">Tất cả phường</option>
          {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </label>
      <label className={field}>
        <span className="block text-xs font-semibold">Trạng thái</span>
        <select name="trang-thai" defaultValue={current?.status ?? ""} className={control}>
          <option value="">Mọi trạng thái</option>
          {Object.entries(REQUEST_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className={field}>
        <span className="block text-xs font-semibold">Từ khoá</span>
        <input name="q" defaultValue={current?.q} placeholder="Tiêu đề hồ sơ" className={control} />
      </label>
      <button className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-hover">
        <SearchIcon /> Lọc
      </button>
    </form>
  );
}
