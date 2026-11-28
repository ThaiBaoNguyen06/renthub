import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ReasonBanner, RequestFacts, RequestHistory } from "@/components/request-details";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { hostActions } from "@/domain/property-request";
import { requireRole } from "@/lib/auth";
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

  return (
    <div className="mt-4">
      <Link href="/host" className="text-sm text-ink-muted hover:text-ink">← Tất cả hồ sơ</Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">{request.title}</h2>
        <RequestStatusBadge status={request.status} />
      </div>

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

      <RequestFacts request={request} />
      <RequestHistory history={request.history} />
    </div>
  );
}
