import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { DashboardShell } from "@/components/dashboard-shell";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPriceVnd } from "@/lib/format";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";
import { countAgentEnquiries } from "@/services/enquiry-service";
import { listAssigned, listQueue } from "@/services/property-request-service";
import { claimRequestAction } from "./requests/actions";

export const metadata: Metadata = { title: "Môi giới", robots: { index: false } };

export default function AgentPage() {
  return (
    <DashboardShell title="Khu vực môi giới">
      <AgentDashboard />
    </DashboardShell>
  );
}

async function AgentDashboard() {
  const agent = await requireRole("agent");
  const [queue, mine, enquiryCounts] = await Promise.all([listQueue(agent), listAssigned(agent), countAgentEnquiries(agent)]);

  return (
    <>
    <div className="mt-4 flex flex-wrap gap-3">
      <Link href="/agent/listings" className="inline-block rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">
        Tin đăng của tôi →
      </Link>
      <Link href="/agent/enquiries" className="inline-flex items-center gap-2 rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">
        Yêu cầu liên hệ
        {enquiryCounts.new > 0 && <span className="rounded-full bg-brand px-2 text-xs font-semibold text-white">{enquiryCounts.new} mới</span>}
        →
      </Link>
    </div>
    <div className="mt-6 grid gap-10 lg:grid-cols-2">
      <section>
        <h2 className="text-lg font-semibold">Hàng chờ ({queue.length})</h2>
        <p className="text-sm text-ink-muted">Hồ sơ chưa có môi giới nhận, cũ nhất ở trên.</p>
        {queue.length === 0 ? (
          <Empty text="Không có hồ sơ nào đang chờ." />
        ) : (
          <ul className="mt-4 divide-y divide-line rounded border border-line">
            {queue.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 p-4">
                <Link href={`/agent/requests/${r.id}`} className="min-w-0 hover:underline">
                  <p className="truncate font-medium">{r.title}</p>
                  <p className="text-sm text-ink-muted">
                    {PROPERTY_TYPE_LABEL[r.propertyType]} · {r.wardName} · {formatPriceVnd(r.monthlyPrice)}/tháng · {formatDate(r.submittedAt)}
                  </p>
                </Link>
                <ActionButton action={claimRequestAction.bind(null, r.id)} label="Nhận" variant="primary" />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Hồ sơ của tôi ({mine.length})</h2>
        <p className="text-sm text-ink-muted">Hồ sơ bạn đang phụ trách, mới cập nhật ở trên.</p>
        {mine.length === 0 ? (
          <Empty text="Bạn chưa nhận hồ sơ nào." />
        ) : (
          <ul className="mt-4 divide-y divide-line rounded border border-line">
            {mine.map((r) => (
              <li key={r.id}>
                <Link href={`/agent/requests/${r.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.title}</p>
                    <p className="text-sm text-ink-muted">{r.wardName} · {formatPriceVnd(r.monthlyPrice)}/tháng</p>
                  </div>
                  <RequestStatusBadge status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
    </>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="mt-4 rounded border border-dashed border-line p-6 text-center text-sm text-ink-muted">{text}</p>;
}
