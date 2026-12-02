import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth";
import { ResetLinkForm } from "./reset-link-form";

export const metadata: Metadata = { title: "Đặt lại mật khẩu", robots: { index: false } };

export default function PasswordResetsPage() {
  return (
    <DashboardShell title="Đặt lại mật khẩu">
      <Content />
    </DashboardShell>
  );
}

async function Content() {
  await requireRole("admin");
  return (
    <div className="mt-4 max-w-xl">
      <Link href="/admin" className="text-sm text-ink-muted hover:text-ink">← Quản trị</Link>
      <p className="mt-4 text-sm text-ink-muted">
        Tạo link để người dùng tự đặt mật khẩu mới. Trước khi gửi, hãy chắc chắn người yêu cầu đúng là chủ tài khoản:
        gọi lại số điện thoại đã đăng ký, không chỉ tin vào tin nhắn.
      </p>
      <ResetLinkForm />
    </div>
  );
}
