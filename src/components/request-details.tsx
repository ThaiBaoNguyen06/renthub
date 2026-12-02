// Read-only blocks shared by the Host and Agent request pages.
import { offerAmount } from "@/domain/commission";
import type { Amenity, Furnishing } from "@/domain/listing-features";
import type { RequestStatus } from "@/domain/property-request";
import { formatDateTime, formatPriceVnd } from "@/lib/format";
import { AMENITY_LABEL, FURNISHING_LABEL, PROPERTY_TYPE_LABEL, REQUEST_STATUS_LABEL } from "@/lib/labels";

type Facts = {
  propertyType: keyof typeof PROPERTY_TYPE_LABEL;
  wardName: string;
  addressLine: string;
  monthlyPrice: number;
  areaSqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  description: string | null;
  hostNotes: string | null;
  depositMonths: number | null;
  minLeaseMonths: number | null;
  furnishing: Furnishing | null;
  availableFrom: string | null;
  amenities: string[];
  commissionOfferPercent: number | null;
};

/** "50% một tháng thuê (7.500.000 ₫)" */
export function formatOffer(monthlyPrice: number, percent: number) {
  return `${percent}% một tháng thuê (${offerAmount(monthlyPrice, percent).toLocaleString("vi-VN")} ₫)`;
}

export function amenityNames(amenities: string[]) {
  return amenities.map((a) => AMENITY_LABEL[a as Amenity] ?? a).join(", ");
}

export function RequestFacts({ request }: { request: Facts }) {
  const facts: [string, string][] = [
    ["Loại nhà", PROPERTY_TYPE_LABEL[request.propertyType]],
    ["Phường", request.wardName],
    ["Địa chỉ", request.addressLine],
    ["Giá thuê", `${formatPriceVnd(request.monthlyPrice)}/tháng`],
    ["Diện tích", request.areaSqm ? `${request.areaSqm} m²` : "—"],
    ["Phòng ngủ", request.bedrooms?.toString() ?? "—"],
    ["Phòng tắm", request.bathrooms?.toString() ?? "—"],
    ["Tiền cọc", request.depositMonths != null ? `${request.depositMonths} tháng` : "—"],
    ["Thuê tối thiểu", request.minLeaseMonths != null ? `${request.minLeaseMonths} tháng` : "—"],
    ["Nội thất", request.furnishing ? FURNISHING_LABEL[request.furnishing] : "—"],
    ["Ngày dọn vào", request.availableFrom ? request.availableFrom.split("-").reverse().join("/") : "—"],
    ["Tiện ích", amenityNames(request.amenities) || "—"],
    ["Hoa hồng đề xuất", request.commissionOfferPercent != null
      ? `${formatOffer(request.monthlyPrice, request.commissionOfferPercent)}, trả một lần`
      : "Trao đổi sau"],
  ];
  return (
    <>
      <dl className="mt-8 grid max-w-2xl grid-cols-[9rem_1fr] gap-y-2 text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {request.description && <TextBlock title="Mô tả" text={request.description} />}
      {request.hostNotes && <TextBlock title="Ghi chú của chủ nhà" text={request.hostNotes} />}
    </>
  );
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return (
    <section className="mt-6 max-w-2xl">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 whitespace-pre-line text-sm">{text}</p>
    </section>
  );
}

type HistoryEntry = { id: string; toStatus: RequestStatus; reason: string | null; createdAt: Date; actorName: string };

export function RequestHistory({ history }: { history: HistoryEntry[] }) {
  return (
    <section className="mt-8 max-w-2xl">
      <h3 className="font-semibold">Lịch sử</h3>
      <ol className="mt-2 space-y-2 border-l border-line pl-4 text-sm">
        {history.map((h) => (
          <li key={h.id}>
            <span className="font-medium">{REQUEST_STATUS_LABEL[h.toStatus]}</span>
            <span className="text-ink-muted"> · {h.actorName} · {formatDateTime(h.createdAt)}</span>
            {h.reason && <p className="text-ink-muted">“{h.reason}”</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Reason box for needs_changes / rejected, taken from the latest history entry. */
export function ReasonBanner({ status, history, hint }: { status: RequestStatus; history: HistoryEntry[]; hint?: string }) {
  const latest = history.at(-1);
  if (!latest?.reason || (status !== "needs_changes" && status !== "rejected")) return null;
  const rejected = status === "rejected";
  return (
    <div className={`mt-4 max-w-2xl rounded p-4 text-sm ${rejected ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
      <p className="font-semibold">{rejected ? "Lý do từ chối" : "Yêu cầu chỉnh sửa"}</p>
      <p className="mt-1 whitespace-pre-line">{latest.reason}</p>
      {hint && <p className="mt-2">{hint}</p>}
    </div>
  );
}
