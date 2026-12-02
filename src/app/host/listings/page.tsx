import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { listMyRequests } from "@/services/property-request-service";
import { AgentContact, Empty, HostListingCard, RequestList } from "../_components/host-cards";
import { HostShell } from "../_components/host-shell";

export const metadata: Metadata = { title: "Tin đăng của tôi", robots: { index: false } };

export default function HostListingsPage() {
  return (
    <HostShell title="Tin đăng của tôi" active="listings">
      <Listings />
    </HostShell>
  );
}

// Read-only (spec §4): the Agent manages the listing, the Host follows it.
async function Listings() {
  const host = await requireRole("host");
  const requests = await listMyRequests(host);
  const shown = requests.filter((r) => r.listing)
    .sort((a, b) => Number(b.listingStatus === "published") - Number(a.listingStatus === "published"));
  const preparing = requests.filter((r) => r.status === "approved" && !r.listing);

  return (
    <>
      <p className="mb-6 text-sm text-ink-muted">Môi giới quản lý tin đăng. Muốn đổi giá, sửa thông tin hoặc gỡ tin, bạn gọi cho môi giới phụ trách.</p>
      {shown.length === 0
        ? <Empty text="Chưa có tin nào được đăng từ hồ sơ của bạn." />
        : (
          <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((r) => (
              <li key={r.id} className="space-y-3">
                <HostListingCard request={r} />
                {r.agent && <AgentContact agent={r.agent} />}
              </li>
            ))}
          </ul>
        )}
      {preparing.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-semibold">Sắp lên web</h2>
          <RequestList requests={preparing} />
        </section>
      )}
    </>
  );
}
