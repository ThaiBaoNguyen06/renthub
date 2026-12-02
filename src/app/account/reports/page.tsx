import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { ReportStatusBadge } from "@/components/report-status-badge";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { REPORT_REASON_LABEL } from "@/lib/labels";
import { getReportableListing, listMyReports } from "@/services/report-service";
import { createReportAction } from "./actions";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Báo cáo vấn đề", robots: { index: false } };

type Props = PageProps<"/account/reports">;

export default function MyReportsPage({ searchParams }: Props) {
  return (
    <DashboardShell title="Báo cáo vấn đề">
      <MyReports searchParams={searchParams} />
    </DashboardShell>
  );
}

// Spec §7. ?tin=<slug> attaches a published listing (link on the listing page).
async function MyReports({ searchParams }: Pick<Props, "searchParams">) {
  const client = await requireRole("client");
  const slug = (await searchParams).tin;
  const [listing, rows] = await Promise.all([
    typeof slug === "string" ? getReportableListing(slug) : null,
    listMyReports(client),
  ]);

  return (
    <>
      {listing && (
        <p className="mt-4 text-sm">
          Báo cáo về tin:{" "}
          <Link href={`/nha-cho-thue/${listing.slug}`} className="font-medium text-brand hover:underline">{listing.title}</Link>
        </p>
      )}
      {slug && !listing && <p className="mt-4 text-sm text-ink-muted">Tin đăng này không còn hiển thị. Bạn vẫn có thể gửi báo cáo chung.</p>}
      <ReportForm action={createReportAction.bind(null, listing?.id ?? null)} />

      {rows.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Báo cáo đã gửi</h2>
          <ul className="mt-4 divide-y divide-line rounded border border-line">
            {rows.map((r) => (
              <li key={r.id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium">{REPORT_REASON_LABEL[r.reason]}</p>
                    <p className="text-sm text-ink-muted">{formatDateTime(r.createdAt)}{r.listingTitle && ` · ${r.listingTitle}`}</p>
                  </div>
                  <ReportStatusBadge status={r.status} />
                </div>
                <p className="mt-2 whitespace-pre-line text-sm wrap-anywhere">{r.message}</p>
                {r.outcome && (
                  <p className="mt-2 whitespace-pre-line rounded bg-slate-50 p-3 text-sm wrap-anywhere"><span className="font-medium">Kết quả xử lý:</span> {r.outcome}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
