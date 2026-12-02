import type { Metadata } from "next";
import Link from "next/link";
import { REPORT_OVERDUE_DAYS } from "@/domain/report";
import { requireRole } from "@/lib/auth";
import { getOverview } from "@/services/admin-service";
import { countReports, listReports } from "@/services/report-service";
import { AdminShell } from "./_components/admin-shell";
import { ReportList, Stat } from "./_components/ui";

export const metadata: Metadata = { title: "Quản trị", robots: { index: false } };

export default function AdminPage() {
  return <AdminShell title="Tổng quan" active="overview"><Overview /></AdminShell>;
}

async function Overview() {
  const admin = await requireRole("admin");
  const [accounts, counts, reports] = await Promise.all([getOverview(admin), countReports(admin), listReports(admin)]);
  const waiting = reports.filter((r) => r.status !== "resolved").slice(0, 5);

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-3 text-lg font-semibold">Vấn đề</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Báo cáo mới" value={counts.new} href="/admin/reports?trang-thai=new" />
          <Stat label="Đang xử lý" value={counts.in_progress} href="/admin/reports?trang-thai=in_progress" />
          <Stat label={`Chờ quá ${REPORT_OVERDUE_DAYS} ngày`} value={counts.overdue} href="/admin/reports" alert />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Tài khoản đang hoạt động</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Môi giới" value={accounts.agent.active} href="/admin/agents?trang-thai=active" />
          <Stat label="Người thuê" value={accounts.client.active} href="/admin/customers?vai-tro=client&trang-thai=active" />
          <Stat label="Chủ nhà" value={accounts.host.active} href="/admin/customers?vai-tro=host&trang-thai=active" />
          <Stat label="Khách mới trong 7 ngày" value={accounts.client.recent + accounts.host.recent} href="/admin/customers" />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Cần xử lý trước</h2>
          <Link href="/admin/reports" className="text-sm font-medium text-brand hover:underline">Xem tất cả</Link>
        </div>
        <ReportList rows={waiting} empty="Không có báo cáo nào đang chờ." />
      </section>
    </div>
  );
}
