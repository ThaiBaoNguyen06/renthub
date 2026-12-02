import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { UnreadBadge } from "@/components/unread-badge";
import { requireRole } from "@/lib/auth";
import { countReports } from "@/services/report-service";
import { listAgents } from "@/services/user-service";
import { CreateAgentForm } from "./create-agent-form";

export const metadata: Metadata = { title: "Quản trị", robots: { index: false } };

export default function AdminPage() {
  return (
    <DashboardShell title="Quản trị">
      <AdminContent />
    </DashboardShell>
  );
}

async function AdminContent() {
  const admin = await requireRole("admin");
  const [agents, reports] = await Promise.all([listAgents(), countReports(admin)]);

  return (
    <>
    <div className="mt-4 flex flex-wrap gap-3">
    <Link href="/admin/reports" className="inline-flex items-center gap-2 rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">
      Báo cáo từ người thuê →
      <UnreadBadge count={reports.new} label="báo cáo mới" />
    </Link>
    <Link href="/admin/password-resets" className="rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">Đặt lại mật khẩu →</Link>
    </div>
    <div className="mt-6 grid gap-10 md:grid-cols-2">
      <section>
        <h2 className="text-lg font-semibold">Tạo tài khoản môi giới</h2>
        <CreateAgentForm />
      </section>

      <section>
        <h2 className="text-lg font-semibold">Danh sách môi giới ({agents.length})</h2>
        <ul className="mt-4 divide-y divide-line rounded border border-line">
          {agents.map((a) => (
            <li key={a.id} className="p-3 text-sm">
              <p className="font-medium">{a.name}</p>
              <p className="text-ink-muted">
                {a.email}
                {a.phone ? ` · ${a.phone}` : ""}
                {a.isActive ? "" : " · Đã khóa"}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
    </>
  );
}
