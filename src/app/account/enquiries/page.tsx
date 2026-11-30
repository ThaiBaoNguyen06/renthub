import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { EnquiryStatusBadge } from "@/components/enquiry-status-badge";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { listMyEnquiries } from "@/services/enquiry-service";

export const metadata: Metadata = { title: "Yêu cầu liên hệ của tôi", robots: { index: false } };

export default function MyEnquiriesPage() {
  return (
    <DashboardShell title="Yêu cầu liên hệ của tôi">
      <MyEnquiries />
    </DashboardShell>
  );
}

// Spec §5: a Client only ever sees their own enquiries (the service filters on the session user).
async function MyEnquiries() {
  const client = await requireRole("client");
  const rows = await listMyEnquiries(client);

  if (rows.length === 0) {
    return (
      <div className="mt-6">
        <p className="text-ink-muted">Bạn chưa gửi yêu cầu liên hệ nào.</p>
        <Link href="/thue-nha-quan-7" className="mt-4 inline-block font-semibold text-brand hover:underline">Tìm nhà ngay →</Link>
      </div>
    );
  }

  return (
    <ul className="mt-6 divide-y divide-line rounded border border-line">
      {rows.map((e) => (
        <li key={e.id} className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {e.listingStatus === "published" ? (
                <Link href={`/nha-cho-thue/${e.listingSlug}`} className="font-medium hover:underline">{e.listingTitle}</Link>
              ) : (
                <p className="font-medium">{e.listingTitle} <span className="text-sm font-normal text-ink-muted">(tin đã gỡ)</span></p>
              )}
              <p className="text-sm text-ink-muted">{e.wardName} · Gửi lúc {formatDateTime(e.createdAt)} · SĐT {e.contactPhone}</p>
            </div>
            <EnquiryStatusBadge status={e.status} />
          </div>
          <p className="mt-2 whitespace-pre-line text-sm">{e.message}</p>
        </li>
      ))}
    </ul>
  );
}
