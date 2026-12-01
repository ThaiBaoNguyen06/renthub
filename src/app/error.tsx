"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Unexpected errors in any page (500). In production the message is hidden by Next;
 * the digest is shown so a user can quote it and we can find it in the server logs.
 */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-sm font-semibold text-red-600">Lỗi hệ thống</p>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Đã có lỗi xảy ra</h1>
      <p className="mt-3 text-ink-muted">
        Có thể do mạng chập chờn hoặc hệ thống đang bận. Bạn thử lại sau ít phút nhé.
      </p>
      {digest && <p className="mt-2 text-xs text-ink-muted">Mã lỗi: {digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button onClick={() => retry()} className="rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover">
          Thử lại
        </button>
        <Link href="/" className="rounded-full border border-line px-6 py-3 font-semibold hover:bg-slate-50">
          Về trang chủ
        </Link>
      </div>
    </main>
  );
}
