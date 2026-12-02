import type { Metadata } from "next";
import Link from "next/link";
import type { RequestStatus } from "@/domain/property-request";
import { requireRole } from "@/lib/auth";
import { REQUEST_STATUS_LABEL } from "@/lib/labels";
import { listMyRequests } from "@/services/property-request-service";
import { Empty, RequestList } from "../_components/host-cards";
import { HostShell } from "../_components/host-shell";

export const metadata: Metadata = { title: "Hồ sơ của tôi", robots: { index: false } };

const STATUSES = Object.keys(REQUEST_STATUS_LABEL) as RequestStatus[];

type Props = PageProps<"/host/requests">;

export default function HostRequestsPage({ searchParams }: Props) {
  return (
    <HostShell title="Hồ sơ của tôi" active="requests">
      <Requests searchParams={searchParams} />
    </HostShell>
  );
}

// ?trang-thai= filters by status. One Host has few requests, so filtering happens here.
async function Requests({ searchParams }: Pick<Props, "searchParams">) {
  const host = await requireRole("host");
  const raw = (await searchParams)["trang-thai"];
  const status = STATUSES.find((s) => s === raw);
  const all = await listMyRequests(host);
  const rows = status ? all.filter((r) => r.status === status) : all;

  return (
    <>
      <nav aria-label="Lọc theo trạng thái" className="mb-6 flex flex-wrap gap-2">
        <Tab href="/host/requests" active={!status} label={`Tất cả (${all.length})`} />
        {STATUSES.map((s) => (
          <Tab key={s} href={`/host/requests?trang-thai=${s}`} active={status === s}
            label={`${REQUEST_STATUS_LABEL[s]} (${all.filter((r) => r.status === s).length})`} />
        ))}
      </nav>
      {rows.length === 0
        ? <Empty text={status ? "Không có hồ sơ nào ở trạng thái này." : "Bạn chưa gửi hồ sơ nào."} />
        : <RequestList requests={rows} />}
    </>
  );
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3.5 py-1.5 text-sm ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
    >
      {label}
    </Link>
  );
}
