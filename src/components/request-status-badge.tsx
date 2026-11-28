import type { RequestStatus } from "@/domain/property-request";
import { REQUEST_STATUS_LABEL, REQUEST_STATUS_STYLE } from "@/lib/labels";

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${REQUEST_STATUS_STYLE[status]}`}>
      {REQUEST_STATUS_LABEL[status]}
    </span>
  );
}
