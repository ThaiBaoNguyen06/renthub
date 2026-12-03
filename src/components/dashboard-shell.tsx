import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { NotificationBell } from "./notification-bell";
import { Logo } from "./site-header";

/** Shared frame for /host, /agent, /admin, /account. */
export function DashboardShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <header className="relative border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <Suspense fallback={null}><Bell /></Suspense>
            <Link href="/" className="text-sm font-medium text-ink-muted hover:text-ink">
              Về trang chủ
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold">{title}</h1>
        {/* Everything below reads the session, so it streams in behind Suspense. */}
        <Suspense fallback={<p className="mt-6 text-ink-muted">Đang tải...</p>}>{children}</Suspense>
      </main>
    </>
  );
}

async function Bell() {
  return (await getCurrentUser()) && <NotificationBell locale="vi" />;
}
