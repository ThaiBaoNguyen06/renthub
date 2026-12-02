import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { DashboardShell } from "@/components/dashboard-shell";
import { ReportStatusBadge } from "@/components/report-status-badge";
import { nextReportAction, REPORT_STATUSES } from "@/domain/report";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { REPORT_ACTION_LABEL, REPORT_REASON_LABEL, REPORT_STATUS_LABEL } from "@/lib/labels";
import { countReports, listReports } from "@/services/report-service";
import { changeReportStatusAction } from "./actions";

export const metadata: Metadata = { title: "Báo cáo từ người thuê", robots: { index: false } };

type Props = PageProps<"/admin/reports">;

export default function AdminReportsPage({ searchParams }: Props) {
  return (
    <DashboardShell title="Báo cáo từ người thuê">
      <Reports searchParams={searchParams} />
    </DashboardShell>
  );
}

// Spec §7: admins only. ?trang-thai= filters by status.
async function Reports({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireRole("admin");
  const raw = (await searchParams)["trang-thai"];
  const status = REPORT_STATUSES.find((s) => s === raw);
  const [rows, counts] = await Promise.all([listReports(admin, status), countReports(admin)]);
  const total = counts.new + counts.in_progress + counts.resolved;

  return (
    <>
      <Link href="/admin" className="mt-4 inline-block text-sm text-ink-muted hover:text-ink">← Quản trị</Link>
      <nav aria-label="Lọc theo trạng thái" className="mt-4 flex flex-wrap gap-2">
        <Tab href="/admin/reports" active={!status} label={`Tất cả (${total})`} />
        {REPORT_STATUSES.map((s) => (
          <Tab key={s} href={`/admin/reports?trang-thai=${s}`} active={status === s} label={`${REPORT_STATUS_LABEL[s]} (${counts[s]})`} />
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="mt-8 text-ink-muted">Không có báo cáo nào.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded border border-line">
          {rows.map((r) => {
            const next = nextReportAction(r.status);
            return (
              <li key={r.id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium">{REPORT_REASON_LABEL[r.reason]}</p>
                    <p className="text-sm text-ink-muted">
                      {r.reporterName} · {r.reporterEmail}{r.reporterPhone && ` · ${r.reporterPhone}`} · {formatDateTime(r.createdAt)}
                    </p>
                    {r.listingTitle && (
                      <p className="mt-1 text-sm">
                        Tin:{" "}
                        {r.listingStatus === "published"
                          ? <Link href={`/nha-cho-thue/${r.listingSlug}`} className="text-brand hover:underline">{r.listingTitle}</Link>
                          : <>{r.listingTitle} <span className="text-ink-muted">(không còn đăng)</span></>}
                      </p>
                    )}
                  </div>
                  <ReportStatusBadge status={r.status} />
                </div>
                <p className="mt-2 whitespace-pre-line rounded bg-slate-50 p-3 text-sm wrap-anywhere">{r.message}</p>
                {next && (
                  <div className="mt-3">
                    <ActionButton
                      action={changeReportStatusAction.bind(null, r.id, next)}
                      label={REPORT_ACTION_LABEL[next]}
                      variant={next === "start" ? "primary" : "plain"}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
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
