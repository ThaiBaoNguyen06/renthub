import type { ListingStatus } from "@/domain/listing";
import { LISTING_STATUS_LABEL, LISTING_STATUS_STYLE } from "@/lib/labels";

export function ListingStatusBadge({ status }: { status: ListingStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${LISTING_STATUS_STYLE[status]}`}>
      {LISTING_STATUS_LABEL[status]}
    </span>
  );
}
