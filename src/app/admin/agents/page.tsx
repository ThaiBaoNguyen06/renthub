import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { ADMIN_PAGE_SIZE, listAccounts } from "@/services/admin-service";
import { AccountFilter, AccountList, activeParam } from "../_components/account";
import { AdminShell } from "../_components/admin-shell";
import { pageParam, Pager, param } from "../_components/ui";
import { CreateAgentForm } from "../create-agent-form";

export const metadata: Metadata = { title: "Môi giới", robots: { index: false } };

type Props = PageProps<"/admin/agents">;

export default function AgentsPage({ searchParams }: Props) {
  return <AdminShell title="Môi giới" active="agents"><Agents searchParams={searchParams} /></AdminShell>;
}

async function Agents({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireRole("admin");
  const query = await searchParams;
  const page = pageParam(query);
  const rows = await listAccounts(admin, { roles: ["agent"], q: param(query, "q").slice(0, 100), active: activeParam(query), page });

  return (
    <>
      <details className="mb-6 rounded-lg border border-line p-4">
        <summary className="cursor-pointer font-semibold">Tạo tài khoản môi giới</summary>
        <div className="max-w-md"><CreateAgentForm /></div>
      </details>
      <AccountFilter path="/admin/agents" query={query} />
      <AccountList rows={rows.slice(0, ADMIN_PAGE_SIZE)} />
      <Pager path="/admin/agents" query={query} page={page} hasNext={rows.length > ADMIN_PAGE_SIZE} />
    </>
  );
}
