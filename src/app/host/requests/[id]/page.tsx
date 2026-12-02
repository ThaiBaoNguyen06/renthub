import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentContact, HostListingCard } from "@/app/host/_components/host-cards";
import { HostShell } from "@/app/host/_components/host-shell";
import { RequestProgress } from "@/app/host/_components/request-progress";
import { ReasonBanner, RequestFacts, RequestHistory } from "@/components/request-details";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { hostActions } from "@/domain/property-request";
import { requireRole } from "@/lib/auth";
import { getMyRequest, listMyRequests } from "@/services/property-request-service";
import { requestIdSchema } from "@/validators/property-request";
import { cancelRequestAction, resubmitRequestAction } from "../actions";
import { RequestButtons } from "./request-buttons";

export const metadata: Metadata = { title: "Chi tiết hồ sơ", robots: { index: false } };

export default function RequestDetailPage({ params }: PageProps<"/host/requests/[id]">) {
  return (
    <HostShell title="Chi tiết hồ sơ" active="requests">
      <RequestDetail params={params} />
    </HostShell>
  );
}

async function RequestDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("host");
  const id = requestIdSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const [request, [summary]] = await Promise.all([getMyRequest(user, id.data), listMyRequests(user, id.data)]);
  if (!request || !summary) notFound(); // missing or another host's: same answer

  const can = hostActions(request, user);

  return (
    <div className="mt-4">
      <Link href="/host/requests" className="text-sm text-ink-muted hover:text-ink">← Tất cả hồ sơ</Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">{request.title}</h2>
        <RequestStatusBadge status={request.status} />
      </div>

      <RequestProgress status={summary.status} listingStatus={summary.listingStatus} />

      <ReasonBanner
        status={request.status}
        history={request.history}
        hint={request.status === "needs_changes" ? "Sửa hồ sơ rồi bấm “Gửi lại cho môi giới”." : undefined}
      />

      <RequestButtons
        editHref={can.edit ? `/host/requests/${request.id}/edit` : null}
        resubmit={can.resubmit ? resubmitRequestAction.bind(null, request.id) : null}
        cancel={can.cancel ? cancelRequestAction.bind(null, request.id) : null}
      />

      {(summary.agent || summary.listing) && (
        <div className="mt-8 grid max-w-2xl gap-4 sm:grid-cols-2 sm:items-start">
          {summary.listing && <HostListingCard request={summary} />}
          {summary.agent && <AgentContact agent={summary.agent} />}
        </div>
      )}

      <RequestFacts request={request} />
      <RequestHistory history={request.history} />
    </div>
  );
}
