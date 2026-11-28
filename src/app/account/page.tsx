import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Tài khoản", robots: { index: false } };

const ROLE_LABEL = { host: "Chủ nhà", agent: "Môi giới", client: "Người thuê", admin: "Quản trị" } as const;

export default function AccountPage() {
  return (
    <DashboardShell title="Tài khoản của tôi">
      <AccountDetails />
    </DashboardShell>
  );
}

// Any logged-in user may open this page.
async function AccountDetails() {
  const user = await requireUser();
  return (
    <dl className="mt-4 grid max-w-md grid-cols-[8rem_1fr] gap-y-2 text-sm">
      <dt className="text-ink-muted">Họ tên</dt>
      <dd>{user.name}</dd>
      <dt className="text-ink-muted">Email</dt>
      <dd>{user.email}</dd>
      <dt className="text-ink-muted">Vai trò</dt>
      <dd>{ROLE_LABEL[user.role]}</dd>
    </dl>
  );
}
