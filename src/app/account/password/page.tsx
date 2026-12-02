import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireUser } from "@/lib/auth";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Đổi mật khẩu", robots: { index: false } };

export default function ChangePasswordPage() {
  return (
    <DashboardShell title="Đổi mật khẩu">
      <ChangePassword />
    </DashboardShell>
  );
}

// Every role may change their own password (spec §8).
async function ChangePassword() {
  const user = await requireUser();
  return (
    <div className="max-w-md">
      <p className="mt-2 text-sm text-ink-muted">Sau khi đổi, các thiết bị khác đang đăng nhập tài khoản này sẽ bị đăng xuất.</p>
      <ChangePasswordForm email={user.email} />
    </div>
  );
}
