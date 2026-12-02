import type { ListingStatus } from "@/domain/listing";
import type { RequestStatus } from "@/domain/property-request";

const STEPS = ["Đã gửi", "Xem xét", "Đã duyệt", "Lên web"];

/** How many steps are reached; null when the request is over (rejected, cancelled, listing taken down). */
function reached(status: RequestStatus, listingStatus: ListingStatus | null) {
  if (status === "rejected" || status === "cancelled" || listingStatus === "archived") return null;
  if (listingStatus === "published") return 4;
  if (status === "approved") return 3;
  return status === "pending" ? 1 : 2;
}

function note(status: RequestStatus, listingStatus: ListingStatus | null) {
  if (listingStatus === "archived") return "Tin đã được gỡ khỏi web.";
  if (listingStatus === "published") return "Tin đang hiển thị trên web.";
  if (listingStatus === "draft") return "Môi giới đang chuẩn bị tin đăng.";
  if (status === "approved") return "Hồ sơ đã duyệt, chờ môi giới tạo tin đăng.";
  if (status === "needs_changes") return "Đang chờ bạn chỉnh sửa.";
  if (status === "accepted") return "Môi giới đang xem xét hồ sơ.";
  if (status === "pending") return "Đang chờ môi giới tiếp nhận.";
  return null;
}

export function RequestProgress({ status, listingStatus }: { status: RequestStatus; listingStatus: ListingStatus | null }) {
  const done = reached(status, listingStatus);
  const text = note(status, listingStatus);
  return (
    <div className="mt-3 max-w-md">
      {done !== null && (
        <ol className="grid grid-cols-4 gap-1.5">
          {STEPS.map((step, i) => (
            <li key={step} className={`border-t-4 pt-1 text-xs ${i < done ? "border-brand font-medium text-ink" : "border-line text-ink-muted"}`}>
              {step}
              <span className="sr-only">{i < done ? " (đã qua)" : " (chưa tới)"}</span>
            </li>
          ))}
        </ol>
      )}
      {text && <p className="mt-1.5 text-sm text-ink-muted">{text}</p>}
    </div>
  );
}
