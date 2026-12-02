import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { ViewingList } from "@/components/viewing-list";
import { requireRole } from "@/lib/auth";
import { listViewings } from "@/services/viewing-service";

export const metadata: Metadata = { title: "Lịch hẹn xem nhà", robots: { index: false } };

export default function MyViewingsPage() {
  return (
    <DashboardShell title="Lịch hẹn xem nhà">
      <MyViewings />
    </DashboardShell>
  );
}

// Only the Client's own viewings (the service filters on the session user).
async function MyViewings() {
  const client = await requireRole("client");
  const { upcoming, past } = await listViewings(client);
  if (upcoming.length + past.length === 0) {
    return (
      <div className="mt-6">
        <p className="text-ink-muted">Bạn chưa đặt lịch xem nhà nào. Mở một tin đăng và bấm &quot;Đặt lịch xem nhà&quot; để chọn giờ.</p>
        <Link href="/thue-nha-quan-7" className="mt-4 inline-block font-semibold text-brand hover:underline">Tìm nhà ngay →</Link>
      </div>
    );
  }
  return <ViewingList upcoming={upcoming} past={past} side="client" />;
}
