import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ReportStatusBadge } from "@/components/report-status-badge";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { LISTING_STATUS_LABEL, REPORT_REASON_LABEL } from "@/lib/labels";
import { getReport } from "@/services/report-service";
import { reportIdSchema } from "@/validators/report";
import { AdminForm } from "../../_components/admin-form";
import { AdminShell } from "../../_components/admin-shell";
import { Field, inputClass, LockBadge, Panel, ReasonField } from "../../_components/ui";
import { resolveReportAction, saveNoteAction, startReportAction, takeDownAction } from "../actions";

export const metadata: Metadata = { title: "Chi tiết báo cáo", robots: { index: false } };

type Props = PageProps<"/admin/reports/[id]">;

export default function ReportPage({ params }: Props) {
  return <AdminShell title="Chi tiết báo cáo" active="reports"><Report params={params} /></AdminShell>;
}

async function Report({ params }: Pick<Props, "params">) {
  const admin = await requireRole("admin");
  const id = reportIdSchema.safeParse((await params).id);
  const r = id.success ? await getReport(admin, id.data) : null;
  if (!r) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/reports" className="text-sm text-ink-muted hover:text-ink">← Danh sách vấn đề</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">{REPORT_REASON_LABEL[r.reason]}</h2>
          <ReportStatusBadge status={r.status} />
        </div>
        <p className="mt-1 text-sm text-ink-muted">Gửi lúc {formatDateTime(r.createdAt)}</p>
      </div>
      <p className="whitespace-pre-line rounded-lg bg-slate-50 p-4 wrap-anywhere">{r.message}</p>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Xử lý">
          {r.status === "new" && <ActionButton action={startReportAction.bind(null, r.id)} label="Bắt đầu xử lý" variant="primary" />}
          {r.status === "in_progress" && (
            <AdminForm action={resolveReportAction.bind(null, r.id)} submitLabel="Đánh dấu đã xong" variant="primary">
              <Field label="Kết quả xử lý (người báo cáo sẽ đọc được)">
                <textarea name="outcome" required maxLength={1000} rows={4} className={inputClass} />
              </Field>
            </AdminForm>
          )}
          {r.status === "resolved" && (
            <p className="whitespace-pre-line text-sm wrap-anywhere">{r.outcome ?? "Đã xong, không ghi kết quả."}</p>
          )}
        </Panel>

        <Panel title="Ghi chú nội bộ">
          <AdminForm action={saveNoteAction.bind(null, r.id)} submitLabel="Lưu ghi chú">
            <Field label="Chỉ admin thấy">
              <textarea name="note" maxLength={2000} rows={4} defaultValue={r.adminNote ?? ""} className={inputClass} />
            </Field>
          </AdminForm>
        </Panel>

        <Panel title="Người báo cáo">
          <p className="text-sm">
            <Link href={`/admin/customers/${r.reporterId}`} className="font-medium text-brand hover:underline">{r.reporterName}</Link>
            <span className="block text-ink-muted wrap-anywhere">{r.reporterEmail}</span>
            {r.reporterPhone && <a href={`tel:${r.reporterPhone}`} className="text-brand hover:underline">{r.reporterPhone}</a>}
          </p>
        </Panel>

        {r.agentId && (
          <Panel title="Môi giới phụ trách lúc báo cáo">
            <div className="flex items-center justify-between gap-3 text-sm">
              <Link href={`/admin/agents/${r.agentId}`} className="font-medium text-brand hover:underline">{r.agentName}</Link>
              <LockBadge isActive={r.agentIsActive ?? false} />
            </div>
          </Panel>
        )}

        {r.listingId && r.listingStatus && (
          <Panel title="Tin bị báo cáo">
            <p className="mb-3 text-sm">
              {r.listingStatus === "published"
                ? <Link href={`/nha-cho-thue/${r.listingSlug}`} className="text-brand hover:underline">{r.listingTitle}</Link>
                : r.listingTitle}
              <span className="text-ink-muted"> · {LISTING_STATUS_LABEL[r.listingStatus]}</span>
            </p>
            <AdminForm action={takeDownAction.bind(null, r.id)} submitLabel="Gỡ tin này" variant="danger" confirmText="Gỡ tin khỏi trang công khai?">
              {r.listingStatus === "published" && <ReasonField />}
            </AdminForm>
            <p className="mt-3 text-sm text-ink-muted">Môi giới vẫn mở lại được tin đã gỡ. Nếu nghi ngờ chính môi giới, hãy khóa tài khoản của họ.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}
