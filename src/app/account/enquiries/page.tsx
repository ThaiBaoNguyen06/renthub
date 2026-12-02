import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { EnquiryStatusBadge } from "@/components/enquiry-status-badge";
import { UnreadBadge } from "@/components/unread-badge";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { listMyEnquiries } from "@/services/enquiry-service";

export const metadata: Metadata = { title: "Tin nhắn của tôi", robots: { index: false } };

export default function MyEnquiriesPage() {
  return (
    <DashboardShell title="Tin nhắn của tôi">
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
        <p className="text-ink-muted">Bạn chưa nhắn cho môi giới nào. Mở một tin đăng và gửi yêu cầu liên hệ để bắt đầu.</p>
        <Link href="/thue-nha-quan-7" className="mt-4 inline-block font-semibold text-brand hover:underline">Tìm nhà ngay →</Link>
      </div>
    );
  }

  return (
    <ul className="mt-6 divide-y divide-line rounded border border-line">
      {rows.map((e) => (
        <li key={e.id} className="relative p-4 hover:bg-slate-50">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {/* The link covers the whole row (after:inset-0). */}
              <Link href={`/account/enquiries/${e.id}`} className="font-medium after:absolute after:inset-0 hover:underline">{e.listingTitle}</Link>
              <p className="text-sm text-ink-muted">
                {e.wardName} · {formatDateTime(e.lastAt ?? e.createdAt)}
                {e.listingStatus !== "published" && " · tin đã gỡ"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <UnreadBadge count={e.unread} label="tin chưa đọc" />
              <EnquiryStatusBadge status={e.status} />
            </div>
          </div>
          <p className={`mt-2 truncate text-sm ${e.unread > 0 ? "font-semibold" : "text-ink-muted"}`}>
            {(!e.lastSenderId || e.lastSenderId === client.id) && "Bạn: "}{e.lastBody ?? e.message}
          </p>
        </li>
      ))}
    </ul>
  );
}
