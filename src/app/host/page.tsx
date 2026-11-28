import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPriceVnd } from "@/lib/format";
import { listMyRequests } from "@/services/property-request-service";

export const metadata: Metadata = { title: "Chủ nhà", robots: { index: false } };

export default function HostPage() {
  return (
    <DashboardShell title="Hồ sơ nhà của tôi">
      <HostDashboard />
    </DashboardShell>
  );
}

async function HostDashboard() {
  const user = await requireRole("host");
  const requests = await listMyRequests(user);

  return (
    <>
      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="text-ink-muted">Xin chào {user.name}. Gửi thông tin nhà để môi giới xem xét và đăng tin.</p>
        <Link href="/host/requests/new" className="shrink-0 rounded bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover">
          + Gửi hồ sơ mới
        </Link>
      </div>

      {requests.length === 0 ? (
        <p className="mt-10 rounded border border-dashed border-line p-8 text-center text-ink-muted">
          Bạn chưa gửi hồ sơ nào.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded border border-line">
          {requests.map((r) => (
            <li key={r.id}>
              <Link href={`/host/requests/${r.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-slate-50">
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.title}</p>
                  <p className="text-sm text-ink-muted">
                    {r.wardName} · {formatPriceVnd(r.monthlyPrice)}/tháng · gửi {formatDate(r.submittedAt)}
                  </p>
                </div>
                <RequestStatusBadge status={r.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
