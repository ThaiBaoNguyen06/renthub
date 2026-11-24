import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Đăng nhập",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">Đăng nhập</h1>
      {/* LoginForm đọc ?registered=1 bằng useSearchParams, nên cần bọc Suspense */}
      <Suspense>
        <LoginForm />
      </Suspense>
      <p className="mt-6 text-sm text-ink-muted">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="font-semibold text-brand hover:underline">
          Đăng ký
        </Link>
      </p>
    </main>
  );
}