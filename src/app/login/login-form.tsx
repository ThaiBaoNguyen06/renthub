"use client";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const justRegistered = params.get("registered") === "1";
  // Only same-site paths: "/host" ok, "//evil.com" or "https://evil.com" not (open redirect)
  const raw = params.get("callbackUrl") ?? "";
  const callbackUrl = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    // Gửi tới /api/auth/callback/credentials, nơi chạy authorize() trong lib/auth.ts
    const res = await signIn("credentials", {
      email: form.get("email"),
      password: form.get("password"),
      redirect: false, // tự xử lý kết quả ở đây
    });

    setPending(false);
    if (!res?.ok || res.error) {
      setError(res?.error === "RATE_LIMITED"
        ? "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút."
        : "Email hoặc mật khẩu không đúng");
      return;
    }
    router.push(callbackUrl);
    router.refresh(); // render lại server components để header hiện tên bạn
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      {justRegistered && (
        <p className="rounded bg-brand-soft p-3 text-sm text-brand">Đăng ký thành công. Mời bạn đăng nhập.</p>
      )}
      <div>
        <label htmlFor="email" className="block text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded border border-line px-3 py-2" />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium">Mật khẩu</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded border border-line px-3 py-2" />
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="w-full rounded bg-brand py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {pending ? "Đang đăng nhập..." : "Đăng nhập"}
      </button>
    </form>
  );
}