import type { Metadata } from "next";
import { CUSTOMER_ROLES } from "@/domain/admin";
import { requireRole } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { ADMIN_PAGE_SIZE, listAccounts } from "@/services/admin-service";
import { AccountFilter, AccountList, activeParam } from "../_components/account";
import { AdminShell } from "../_components/admin-shell";
import { inputClass, pageParam, Pager, param } from "../_components/ui";

export const metadata: Metadata = { title: "Khách hàng", robots: { index: false } };

type Props = PageProps<"/admin/customers">;

export default function CustomersPage({ searchParams }: Props) {
  return <AdminShell title="Khách hàng" active="customers"><Customers searchParams={searchParams} /></AdminShell>;
}

async function Customers({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireRole("admin");
  const query = await searchParams;
  const page = pageParam(query);
  const role = CUSTOMER_ROLES.find((r) => r === param(query, "vai-tro"));
  const rows = await listAccounts(admin, {
    roles: role ? [role] : [...CUSTOMER_ROLES], q: param(query, "q").slice(0, 100), active: activeParam(query), page,
  });

  return (
    <>
      <AccountFilter path="/admin/customers" query={query}>
        <select name="vai-tro" aria-label="Vai trò" defaultValue={role ?? ""} className={`${inputClass} sm:w-auto!`}>
          <option value="">Người thuê và chủ nhà</option>
          {CUSTOMER_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
      </AccountFilter>
      <AccountList rows={rows.slice(0, ADMIN_PAGE_SIZE)} showRole />
      <Pager path="/admin/customers" query={query} page={page} hasNext={rows.length > ADMIN_PAGE_SIZE} />
    </>
  );
}
