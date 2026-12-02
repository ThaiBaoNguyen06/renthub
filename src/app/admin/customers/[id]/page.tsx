import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CUSTOMER_ROLES } from "@/domain/admin";
import { requireRole } from "@/lib/auth";
import { getAccount, listAdminActions } from "@/services/admin-service";
import { listReports } from "@/services/report-service";
import { userIdSchema } from "@/validators/admin";
import { ContactPanel, LockPanel, PasswordPanel } from "../../_components/account";
import { AdminShell } from "../../_components/admin-shell";
import { ActionList, ReportList } from "../../_components/ui";

export const metadata: Metadata = { title: "Chi tiết khách hàng", robots: { index: false } };

type Props = PageProps<"/admin/customers/[id]">;

export default function CustomerPage({ params }: Props) {
  return <AdminShell title="Chi tiết khách hàng" active="customers"><Customer params={params} /></AdminShell>;
}

async function Customer({ params }: Pick<Props, "params">) {
  const admin = await requireRole("admin");
  const id = userIdSchema.safeParse((await params).id);
  const user = id.success ? await getAccount(admin, id.data, CUSTOMER_ROLES) : null;
  if (!user) notFound();
  const [reports, history] = await Promise.all([
    listReports(admin, { reporterId: user.id }), listAdminActions(admin, { userId: user.id }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/customers" className="text-sm text-ink-muted hover:text-ink">← Danh sách khách hàng</Link>
        <h2 className="mt-2 text-xl font-semibold">{user.name}</h2>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ContactPanel user={user} />
        <LockPanel user={user} />
        <PasswordPanel user={user} />
      </div>
      {user.role === "client" && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Báo cáo đã gửi ({reports.length})</h2>
          <ReportList rows={reports} empty="Chưa gửi báo cáo nào." />
        </section>
      )}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Thao tác gần đây</h2>
        <ActionList rows={history.slice(0, 10)} />
      </section>
    </div>
  );
}
