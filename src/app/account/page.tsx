import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { AvatarForm } from "./avatar-form";
import { UnreadBadge } from "@/components/unread-badge";
import { requireUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";
import { countClientUnread } from "@/services/enquiry-service";

export const metadata: Metadata = { title: "Tài khoản", robots: { index: false } };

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
    <>
    {user.role === "client" && (
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href="/account/viewings" className="rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">Lịch hẹn xem nhà →</Link>
        <Link href="/account/saved" className="rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">Tin đã lưu →</Link>
        <Link href="/account/enquiries" className="flex items-center gap-2 rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">
          Tin nhắn →
          <UnreadBadge count={await countClientUnread(user)} label="cuộc trò chuyện có tin mới" />
        </Link>
        <Link href="/account/reports" className="rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">Báo cáo vấn đề →</Link>
      </div>
    )}
    <AvatarForm name={user.name} path={user.avatarPath} />
    <dl className="mt-6 grid max-w-md grid-cols-[8rem_1fr] gap-y-2 text-sm">
      <dt className="text-ink-muted">Họ tên</dt>
      <dd>{user.name}</dd>
      <dt className="text-ink-muted">Email</dt>
      <dd>{user.email}</dd>
      <dt className="text-ink-muted">Vai trò</dt>
      <dd>{ROLE_LABEL[user.role]}</dd>
    </dl>
    <Link href="/account/password" className="mt-6 inline-block text-sm font-semibold text-brand hover:underline">Đổi mật khẩu →</Link>
    </>
  );
}
