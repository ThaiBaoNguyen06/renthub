import { ENQUIRY_STATUS_LABEL, ENQUIRY_STATUS_STYLE } from "@/lib/labels";
import type { EnquiryStatus } from "@/domain/enquiry";

export function EnquiryStatusBadge({ status }: { status: EnquiryStatus }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${ENQUIRY_STATUS_STYLE[status]}`}>
      {ENQUIRY_STATUS_LABEL[status]}
    </span>
  );
}
