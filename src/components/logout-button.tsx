"use client";

import { signOut } from "next-auth/react";

export function LogoutButton() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/" })}
      className="rounded-full px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-slate-100"
    >
      Đăng xuất
    </button>
  );
}