import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = { title: "Môi giới", robots: { index: false } };

export default function AgentPage() {
  return (
    <DashboardShell title="Khu vực môi giới">
      <AgentDashboard />
    </DashboardShell>
  );
}

async function AgentDashboard() {
  const user = await requireRole("agent");
  return <p className="mt-4">Xin chào {user.name}. Hàng chờ hồ sơ sẽ hiện ở đây (bước 8).</p>;
}
