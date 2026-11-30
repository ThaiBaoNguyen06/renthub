import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth";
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
  await requireRole("admin");
  const agents = await listAgents();

  return (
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
  );
}
