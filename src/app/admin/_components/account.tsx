import Link from "next/link";
import { formatDate } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/labels";
import type { getAccount, listAccounts } from "@/services/admin-service";
import { lockAccountAction, unlockAccountAction } from "../actions";
import { AdminForm } from "./admin-form";
import { ResetLink } from "./reset-link";
import { accountHref, inputClass, LockBadge, Panel, param, ReasonField, type Query } from "./ui";

type Account = NonNullable<Awaited<ReturnType<typeof getAccount>>>;

/** Search by name, email or phone + status; `children` adds filters of the page. */
export function AccountFilter({ path, query, children }: { path: string; query: Query; children?: React.ReactNode }) {
  return (
    <form action={path} role="search" className="mb-6 flex flex-wrap gap-3">
      <input type="search" name="q" aria-label="Tìm theo tên, email hoặc số điện thoại" placeholder="Tên, email hoặc số điện thoại"
        defaultValue={param(query, "q")} className={`${inputClass} min-w-60 flex-1`} />
      {children}
      <select name="trang-thai" aria-label="Trạng thái" defaultValue={param(query, "trang-thai")} className={`${inputClass} sm:w-auto!`}>
        <option value="">Mọi trạng thái</option>
        <option value="active">Đang hoạt động</option>
        <option value="locked">Đã khóa</option>
      </select>
      <button className="min-h-11 rounded bg-ink px-5 text-sm font-medium text-white">Tìm</button>
    </form>
  );
}

export function activeParam(query: Query) {
  const v = param(query, "trang-thai");
  return v === "active" ? true : v === "locked" ? false : undefined;
}

export function AccountList({ rows, showRole = false }: { rows: Awaited<ReturnType<typeof listAccounts>>; showRole?: boolean }) {
  if (rows.length === 0) return <p className="text-ink-muted">Không tìm thấy tài khoản nào.</p>;
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {rows.map((u) => (
        <li key={u.id}>
          <Link href={accountHref(u.role, u.id)} className="flex items-start justify-between gap-4 p-4 hover:bg-slate-50">
            <span className="min-w-0 text-sm">
              <span className="block font-medium">{u.name}{showRole && <span className="font-normal text-ink-muted"> · {ROLE_LABEL[u.role]}</span>}</span>
              <span className="block text-ink-muted wrap-anywhere">{u.email}{u.phone && ` · ${u.phone}`}</span>
              <span className="block text-ink-muted">Tạo ngày {formatDate(u.createdAt)}</span>
            </span>
            <LockBadge isActive={u.isActive} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ContactPanel({ user }: { user: Account }) {
  return (
    <Panel title="Thông tin liên hệ">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-ink-muted">Vai trò</dt><dd>{ROLE_LABEL[user.role]}</dd>
        <dt className="text-ink-muted">Email</dt><dd className="wrap-anywhere">{user.email}</dd>
        <dt className="text-ink-muted">Điện thoại</dt>
        <dd>{user.phone ? <a href={`tel:${user.phone}`} className="text-brand hover:underline">{user.phone}</a> : "Chưa có"}</dd>
        <dt className="text-ink-muted">Ngày tạo</dt><dd>{formatDate(user.createdAt)}</dd>
        <dt className="text-ink-muted">Trạng thái</dt><dd><LockBadge isActive={user.isActive} /></dd>
      </dl>
    </Panel>
  );
}

export function PasswordPanel({ user }: { user: Account }) {
  if (!user.isActive) return null;
  return <Panel title="Quên mật khẩu"><ResetLink userId={user.id} /></Panel>;
}

/** `openWork`: homes an Agent still looks after. They must be handed over first, or the box ticked (spec §9). */
export function LockPanel({ user, openWork = 0 }: { user: Account; openWork?: number }) {
  if (!user.isActive) {
    return (
      <Panel title="Mở khóa tài khoản">
        <AdminForm key="unlock" action={unlockAccountAction.bind(null, user.id)} submitLabel="Mở khóa" variant="primary"><ReasonField /></AdminForm>
      </Panel>
    );
  }
  return (
    <Panel title="Khóa tài khoản">
      <p className="mb-3 text-sm text-ink-muted">Người này bị đăng xuất ngay và không đăng nhập được cho tới khi mở khóa. Dữ liệu được giữ nguyên.</p>
      <AdminForm key="lock" action={lockAccountAction.bind(null, user.id)} submitLabel="Khóa tài khoản" variant="danger" confirmText={`Khóa tài khoản của ${user.name}?`}>
        <ReasonField />
        {openWork > 0 && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="force" className="mt-0.5 h-4 w-4" />
            <span>Khẩn cấp: khóa ngay, bàn giao {openWork} căn sau. Cho tới khi bàn giao, khách của môi giới này không có ai trả lời.</span>
          </label>
        )}
      </AdminForm>
    </Panel>
  );
}
