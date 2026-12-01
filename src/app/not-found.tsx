import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Không tìm thấy trang", robots: { index: false } };

/** Every notFound() and unknown URL lands here (Next sends noindex with it). */
export default function NotFound() {
  return (
    <>
      <SiteHeader compact />
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
        <p className="text-sm font-semibold text-brand">Lỗi 404</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Không tìm thấy trang</h1>
        <p className="mt-3 text-ink-muted">
          Trang bạn tìm không tồn tại, đã được gỡ hoặc bạn không có quyền xem.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-full bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover">
            Về trang chủ
          </Link>
          <Link href="/thue-nha-quan-7" className="rounded-full border border-line px-6 py-3 font-semibold hover:bg-slate-50">
            Tìm nhà Quận 7
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
