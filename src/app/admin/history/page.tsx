import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { ADMIN_PAGE_SIZE, listAdminActions } from "@/services/admin-service";
import { AdminShell } from "../_components/admin-shell";
import { ActionList, pageParam, Pager } from "../_components/ui";

export const metadata: Metadata = { title: "Lịch sử thao tác", robots: { index: false } };

type Props = PageProps<"/admin/history">;

export default function HistoryPage({ searchParams }: Props) {
  return <AdminShell title="Lịch sử thao tác" active="history"><History searchParams={searchParams} /></AdminShell>;
}

async function History({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireRole("admin");
  const query = await searchParams;
  const page = pageParam(query);
  const rows = await listAdminActions(admin, { page });
  return (
    <>
      <ActionList rows={rows.slice(0, ADMIN_PAGE_SIZE)} />
      <Pager path="/admin/history" query={query} page={page} hasNext={rows.length > ADMIN_PAGE_SIZE} />
    </>
  );
}
