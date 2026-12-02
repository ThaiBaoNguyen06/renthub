import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ReasonBanner, RequestFacts, RequestHistory } from "@/components/request-details";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { canTransition } from "@/domain/property-request";
import { requireRole } from "@/lib/auth";
import { findListingIdForRequest } from "@/services/listing-service";
import { getRequestForAgent } from "@/services/property-request-service";
import { AgentShell } from "../../_components/agent-shell";
import { createListingAction } from "../../listings/actions";
import { requestIdSchema } from "@/validators/property-request";
import {
  approveRequestAction,
  claimRequestAction,
  rejectRequestAction,
  requestChangesAction,
  saveAgentNotesAction,
} from "../actions";
import { NotesForm, ReasonForm } from "./review-forms";

export const metadata: Metadata = { title: "Xem xét hồ sơ", robots: { index: false } };

export default function AgentRequestPage({ params }: PageProps<"/agent/requests/[id]">) {
  return (
    <AgentShell title="Xem xét hồ sơ" active="requests">
      <AgentRequest params={params} />
    </AgentShell>
  );
}

async function AgentRequest({ params }: { params: Promise<{ id: string }> }) {
  const agent = await requireRole("agent");
  const id = requestIdSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const request = await getRequestForAgent(agent, id.data);
  if (!request) notFound(); // missing or another agent's

  // UI hints only; every action is checked again in the service.
  const can = {
    claim: canTransition(request, "claim", agent).ok,
    review: canTransition(request, "approve", agent).ok, // same rule for changes / reject (plus a reason)
  };
  const mine = request.assignedAgentId === agent.id;
  const listingId = request.status === "approved" && mine ? await findListingIdForRequest(agent, request.id) : null;

  return (
    <div className="mt-4">
      <Link href="/agent/requests" className="text-sm text-ink-muted hover:text-ink">← Tất cả hồ sơ</Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">{request.title}</h2>
        <RequestStatusBadge status={request.status} />
      </div>

      <ReasonBanner
        status={request.status}
        history={request.history}
        hint={request.status === "needs_changes" ? "Đang chờ chủ nhà sửa và gửi lại." : undefined}
      />

      {can.claim && (
        <section className="mt-6 max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton action={claimRequestAction.bind(null, request.id)} label="Chấp nhận hồ sơ" variant="primary" />
            <p className="text-sm text-ink-muted">Bạn sẽ phụ trách hồ sơ này và thấy liên hệ của chủ nhà.</p>
          </div>
          <ReasonForm
            action={rejectRequestAction.bind(null, request.id)}
            label="Không chấp nhận"
            placeholder="Lý do (chủ nhà sẽ thấy). Hồ sơ sẽ đóng với mọi môi giới."
            danger
          />
        </section>
      )}

      {can.review && (
        <section className="mt-6 max-w-2xl space-y-4">
          <h3 className="font-semibold">Xem xét</h3>
          <ActionButton
            action={approveRequestAction.bind(null, request.id)}
            label="Duyệt hồ sơ"
            variant="primary"
            confirmText="Duyệt hồ sơ này? Sau đó bạn có thể tạo tin đăng."
          />
          <ReasonForm
            action={requestChangesAction.bind(null, request.id)}
            label="Yêu cầu chỉnh sửa"
            placeholder="Chủ nhà cần sửa gì? VD: bổ sung diện tích, sửa giá..."
          />
          <ReasonForm
            action={rejectRequestAction.bind(null, request.id)}
            label="Từ chối"
            placeholder="Lý do từ chối (chủ nhà sẽ thấy)"
            danger
          />
        </section>
      )}

      {request.status === "approved" && mine && (
        <div className="mt-6 flex max-w-2xl flex-wrap items-center gap-4 rounded bg-green-50 p-4 text-sm text-green-800">
          {listingId ? (
            <>
              <p>Hồ sơ đã có tin đăng.</p>
              <Link href={`/agent/listings/${listingId}`} className="rounded border border-green-300 bg-white px-4 py-2 font-medium hover:bg-green-100">
                Xem tin đăng
              </Link>
            </>
          ) : (
            <>
              <p>Hồ sơ đã duyệt. Tạo tin đăng nháp từ thông tin này (địa chỉ và ghi chú không được sao chép).</p>
              <ActionButton action={createListingAction.bind(null, request.id)} label="Tạo tin đăng" variant="primary" />
            </>
          )}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div>
          <RequestFacts request={request} />
          <RequestHistory history={request.history} />
        </div>

        {mine && (
          <aside className="space-y-4">
            {request.host && (
              <div className="rounded border border-line p-4 text-sm">
                <p className="font-semibold">Chủ nhà</p>
                <p className="mt-1">{request.host.name}</p>
                <p className="text-ink-muted">{request.host.email}</p>
                {request.host.phone && <p className="text-ink-muted">{request.host.phone}</p>}
              </div>
            )}
            <NotesForm action={saveAgentNotesAction.bind(null, request.id)} defaultValue={request.agentNotes ?? ""} />
          </aside>
        )}
      </div>
    </div>
  );
}
