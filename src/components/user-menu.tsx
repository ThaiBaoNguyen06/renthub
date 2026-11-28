import Link from "next/link";
import { dashboardPath, getSession } from "@/lib/auth";
import { UserIcon } from "./icons";
import { LogoutButton } from "./logout-button";

export async function UserMenu() {
  const session = await getSession();
  if (!session) return <LoginLink />;

  return (
    <div className="flex items-center gap-1">
      <span className="hidden text-sm font-medium sm:inline">Xin chào, {session.user.name}</span>
      <Link
        href={dashboardPath(session.user.role)}
        className="rounded-full px-3 py-2 text-sm font-semibold hover:bg-slate-100"
      >
        Bảng điều khiển
      </Link>
      <LogoutButton />
    </div>
  );
}

export function LoginLink() {
  return (
    <Link
      href="/login"
      aria-label="Đăng nhập"
      className="grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-ink transition-colors hover:bg-slate-200"
    >
      <UserIcon />
    </Link>
  );
}