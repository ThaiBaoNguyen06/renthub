import type { ReportStatus } from "@/domain/report";
import { REPORT_STATUS_LABEL, REPORT_STATUS_STYLE } from "@/lib/labels";

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${REPORT_STATUS_STYLE[status]}`}>
      {REPORT_STATUS_LABEL[status]}
    </span>
  );
}
