import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Chủ nhà", robots: { index: false } };

export default function HostPage() {
  return (
    <DashboardShell title="Khu vực chủ nhà">
      <HostDashboard />
    </DashboardShell>
  );
}

async function HostDashboard() {
  const user = await requireRole("host");
  return <p className="mt-4">Xin chào {user.name}. Hồ sơ nhà của bạn sẽ hiện ở đây (bước 6).</p>;
}
