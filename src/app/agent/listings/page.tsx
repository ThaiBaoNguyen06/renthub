import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { ListingStatusBadge } from "@/components/listing-status-badge";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPriceVnd } from "@/lib/format";
import { listingImageUrl } from "@/lib/image-url";
import { listMyListings } from "@/services/listing-service";

export const metadata: Metadata = { title: "Tin đăng của tôi", robots: { index: false } };

export default function AgentListingsPage() {
  return (
    <DashboardShell title="Tin đăng của tôi">
      <MyListings />
    </DashboardShell>
  );
}

async function MyListings() {
  const agent = await requireRole("agent");
  const listings = await listMyListings(agent);

  return (
    <div className="mt-4">
      <Link href="/agent" className="text-sm text-ink-muted hover:text-ink">← Về khu vực môi giới</Link>
      <p className="mt-3 text-sm text-ink-muted">Tin đăng được tạo từ hồ sơ đã duyệt. Mở một hồ sơ đã duyệt để tạo tin mới.</p>

      {listings.length === 0 ? (
        <p className="mt-6 rounded border border-dashed border-line p-6 text-center text-sm text-ink-muted">Bạn chưa có tin đăng nào.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded border border-line">
          {listings.map((l) => (
            <li key={l.id}>
              <Link href={`/agent/listings/${l.id}`} className="flex items-center gap-4 p-3 hover:bg-slate-50">
                <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded bg-slate-100">
                  {l.coverPath && <Image src={listingImageUrl(l.coverPath)} alt="" fill sizes="96px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{l.title}</p>
                  <p className="text-sm text-ink-muted">{l.wardName} · {formatPriceVnd(l.monthlyPrice)}/tháng · Cập nhật {formatDate(l.updatedAt)}</p>
                </div>
                <ListingStatusBadge status={l.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
