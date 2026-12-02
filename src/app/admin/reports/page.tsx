import type { Metadata } from "next";
import Link from "next/link";
import { REPORT_REASONS, REPORT_STATUSES } from "@/domain/report";
import { requireRole } from "@/lib/auth";
import { REPORT_REASON_LABEL, REPORT_STATUS_LABEL } from "@/lib/labels";
import { countReports, listReports } from "@/services/report-service";
import { AdminShell } from "../_components/admin-shell";
import { inputClass, param, ReportList } from "../_components/ui";

export const metadata: Metadata = { title: "Vấn đề từ người thuê", robots: { index: false } };

type Props = PageProps<"/admin/reports">;

export default function AdminReportsPage({ searchParams }: Props) {
  return <AdminShell title="Vấn đề từ người thuê" active="reports"><Reports searchParams={searchParams} /></AdminShell>;
}

// Spec §7, §9. ?trang-thai= filters by status, ?ly-do= by reason.
async function Reports({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireRole("admin");
  const query = await searchParams;
  const status = REPORT_STATUSES.find((s) => s === param(query, "trang-thai"));
  const reason = REPORT_REASONS.find((r) => r === param(query, "ly-do"));
  const [rows, counts] = await Promise.all([listReports(admin, { status, reason }), countReports(admin)]);
  const href = (s?: string) => `/admin/reports?${new URLSearchParams({ ...(s && { "trang-thai": s }), ...(reason && { "ly-do": reason }) })}`;

  return (
    <>
      <nav aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
        <Tab href={href()} active={!status} label={`Tất cả (${counts.new + counts.in_progress + counts.resolved})`} />
        {REPORT_STATUSES.map((s) => <Tab key={s} href={href(s)} active={status === s} label={`${REPORT_STATUS_LABEL[s]} (${counts[s]})`} />)}
      </nav>
      <form action="/admin/reports" className="my-6 flex flex-wrap gap-3">
        {status && <input type="hidden" name="trang-thai" value={status} />}
        <select key={reason} name="ly-do" aria-label="Lý do" defaultValue={reason ?? ""} className={`${inputClass} sm:w-auto!`}>
          <option value="">Mọi lý do</option>
          {REPORT_REASONS.map((r) => <option key={r} value={r}>{REPORT_REASON_LABEL[r]}</option>)}
        </select>
        <button className="min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-slate-50">Lọc</button>
      </form>
      <ReportList rows={rows} empty="Không có báo cáo nào." />
    </>
  );
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3.5 py-1.5 text-sm ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
    >
      {label}
    </Link>
  );
}
