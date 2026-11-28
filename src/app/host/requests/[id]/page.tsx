import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { hostActions } from "@/domain/property-request";
import { requireRole } from "@/lib/auth";
import { formatDateTime, formatPriceVnd } from "@/lib/format";
import { PROPERTY_TYPE_LABEL, REQUEST_STATUS_LABEL } from "@/lib/labels";
import { getMyRequest } from "@/services/property-request-service";
import { requestIdSchema } from "@/validators/property-request";
import { cancelRequestAction, resubmitRequestAction } from "../actions";
import { RequestButtons } from "./request-buttons";

export const metadata: Metadata = { title: "Chi tiết hồ sơ", robots: { index: false } };

export default function RequestDetailPage({ params }: PageProps<"/host/requests/[id]">) {
  return (
    <DashboardShell title="Chi tiết hồ sơ">
      <RequestDetail params={params} />
    </DashboardShell>
  );
}

async function RequestDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("host");
  const id = requestIdSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const request = await getMyRequest(user, id.data);
  if (!request) notFound(); // missing or another host's: same answer

  const can = hostActions(request, user);
  // The reason the Host needs to see: latest "needs changes" / "rejected" entry
  const latest = request.history.at(-1);
  const showReason = latest?.reason && (request.status === "needs_changes" || request.status === "rejected");

  const facts: [string, string][] = [
    ["Loại nhà", PROPERTY_TYPE_LABEL[request.propertyType]],
    ["Phường", request.wardName],
    ["Địa chỉ", request.addressLine],
    ["Giá thuê", `${formatPriceVnd(request.monthlyPrice)}/tháng`],
    ["Diện tích", request.areaSqm ? `${request.areaSqm} m²` : "—"],
    ["Phòng ngủ", request.bedrooms?.toString() ?? "—"],
    ["Phòng tắm", request.bathrooms?.toString() ?? "—"],
  ];

  return (
    <div className="mt-4">
      <Link href="/host" className="text-sm text-ink-muted hover:text-ink">← Tất cả hồ sơ</Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">{request.title}</h2>
        <RequestStatusBadge status={request.status} />
      </div>

      {showReason && (
        <div className={`mt-4 rounded p-4 text-sm ${request.status === "rejected" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>
          <p className="font-semibold">{request.status === "rejected" ? "Lý do từ chối" : "Môi giới yêu cầu chỉnh sửa"}</p>
          <p className="mt-1 whitespace-pre-line">{latest.reason}</p>
          {request.status === "needs_changes" && <p className="mt-2">Sửa hồ sơ rồi bấm “Gửi lại cho môi giới”.</p>}
        </div>
      )}

      <RequestButtons
        editHref={can.edit ? `/host/requests/${request.id}/edit` : null}
        resubmit={can.resubmit ? resubmitRequestAction.bind(null, request.id) : null}
        cancel={can.cancel ? cancelRequestAction.bind(null, request.id) : null}
      />

      <dl className="mt-8 grid max-w-2xl grid-cols-[9rem_1fr] gap-y-2 text-sm">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      {request.description && (
        <section className="mt-6 max-w-2xl">
          <h3 className="font-semibold">Mô tả</h3>
          <p className="mt-1 whitespace-pre-line text-sm">{request.description}</p>
        </section>
      )}
      {request.hostNotes && (
        <section className="mt-6 max-w-2xl">
          <h3 className="font-semibold">Ghi chú cho môi giới</h3>
          <p className="mt-1 whitespace-pre-line text-sm">{request.hostNotes}</p>
        </section>
      )}

      <section className="mt-8 max-w-2xl">
        <h3 className="font-semibold">Lịch sử</h3>
        <ol className="mt-2 space-y-2 border-l border-line pl-4 text-sm">
          {request.history.map((h) => (
            <li key={h.id}>
              <span className="font-medium">{REQUEST_STATUS_LABEL[h.toStatus]}</span>
              <span className="text-ink-muted"> · {h.actorName} · {formatDateTime(h.createdAt)}</span>
              {h.reason && <p className="text-ink-muted">“{h.reason}”</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
