import Link from "next/link";
import { getSession } from "@/lib/auth";
import { UserIcon } from "./icons";
import { LogoutButton } from "./logout-button";

export async function UserMenu() {
  const session = await getSession();
  if (!session) return <LoginLink />;

  return (
    <div className="flex items-center gap-1">
      <span className="hidden text-sm font-medium sm:inline">Xin chào, {session.user.name}</span>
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