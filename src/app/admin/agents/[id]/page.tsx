import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getAccount, getAgentWork, listActiveAgents, listAdminActions } from "@/services/admin-service";
import { listReports } from "@/services/report-service";
import { userIdSchema } from "@/validators/admin";
import { ContactPanel, LockPanel, PasswordPanel } from "../../_components/account";
import { AdminForm } from "../../_components/admin-form";
import { AdminShell } from "../../_components/admin-shell";
import { ActionList, Field, inputClass, Panel, ReasonField, ReportList, Stat } from "../../_components/ui";
import { handOverAction, updateAgentAction } from "../../actions";

export const metadata: Metadata = { title: "Chi tiết môi giới", robots: { index: false } };

type Props = PageProps<"/admin/agents/[id]">;

export default function AgentPage({ params }: Props) {
  return <AdminShell title="Chi tiết môi giới" active="agents"><Agent params={params} /></AdminShell>;
}

// Spec §9: how much work the Agent has, never which homes.
async function Agent({ params }: Pick<Props, "params">) {
  const admin = await requireRole("admin");
  const id = userIdSchema.safeParse((await params).id);
  const user = id.success ? await getAccount(admin, id.data, ["agent"]) : null;
  if (!user) notFound();
  const [work, reports, agents, history] = await Promise.all([
    getAgentWork(admin, user.id), listReports(admin, { agentId: user.id }), listActiveAgents(admin), listAdminActions(admin, { userId: user.id }),
  ]);
  const others = agents.filter((a) => a.id !== user.id);
  const canHandOver = work.homes > 0 && others.length > 0;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/agents" className="text-sm text-ink-muted hover:text-ink">← Danh sách môi giới</Link>
        <h2 className="mt-2 text-xl font-semibold">{user.name}</h2>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Căn đang phụ trách" value={work.homes} />
        <Stat label="Tin đang đăng" value={work.published} />
        <Stat label="Liên hệ chưa trả lời" value={work.unanswered} alert />
        <Stat label="Lịch hẹn sắp tới" value={work.viewings} />
        <Stat label="Báo cáo liên quan" value={reports.length} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ContactPanel user={user} />
        <Panel title="Sửa thông tin">
          <AdminForm action={updateAgentAction.bind(null, user.id)} submitLabel="Lưu">
            <Field label="Họ tên"><input name="name" required defaultValue={user.name} className={inputClass} /></Field>
            <Field label="Số điện thoại"><input name="phone" type="tel" defaultValue={user.phone ?? ""} className={inputClass} /></Field>
          </AdminForm>
        </Panel>
        <Panel title="Bàn giao công việc">
          <p className="mb-3 text-sm text-ink-muted">
            {work.homes === 0
              ? "Môi giới này không có việc cần bàn giao."
              : canHandOver
                ? `Chuyển cả ${work.homes} căn, cùng tin đăng, trò chuyện và lịch hẹn, sang một môi giới khác.`
                : "Chưa có môi giới nào khác đang hoạt động để nhận việc."}
          </p>
          <AdminForm action={handOverAction.bind(null, user.id)} submitLabel="Bàn giao" variant="primary" confirmText={`Chuyển toàn bộ ${work.homes} căn của ${user.name}?`}>
            {canHandOver && (
              <>
                <Field label="Môi giới nhận việc">
                  <select name="toAgentId" required defaultValue="" className={inputClass}>
                    <option value="" disabled>Chọn môi giới</option>
                    {others.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.email})</option>)}
                  </select>
                </Field>
                <ReasonField />
              </>
            )}
          </AdminForm>
        </Panel>
        <LockPanel user={user} openWork={work.homes} />
        <PasswordPanel user={user} />
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Báo cáo liên quan</h2>
        <ReportList rows={reports} empty="Chưa có báo cáo nào về tin của môi giới này." />
      </section>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Thao tác gần đây</h2>
        <ActionList rows={history.slice(0, 10)} />
      </section>
    </div>
  );
}
