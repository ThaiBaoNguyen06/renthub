"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";

export function LoginForm({ locale = DEFAULT_LOCALE }: { locale?: Locale }) {
  const t = getMessages(locale).login;
  const router = useRouter();
  const params = useSearchParams();
  const justRegistered = params.get("registered") === "1";
  const justReset = params.get("reset") === "1";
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
      setError(res?.error === "RATE_LIMITED" ? t.rateLimited : t.wrong);
      return;
    }
    router.push(callbackUrl);
    router.refresh(); // render lại server components để header hiện tên bạn
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      {justRegistered && (
        <p className="rounded bg-brand-soft p-3 text-sm text-brand">{t.registered}</p>
      )}
      {justReset && <p className="rounded bg-brand-soft p-3 text-sm text-brand">{t.passwordSaved}</p>}
      <div>
        <label htmlFor="email" className="block text-sm font-medium">{t.email}</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded border border-line px-3 py-2" />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium">{t.password}</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded border border-line px-3 py-2" />
        <Link href="/forgot-password" className="mt-2 inline-block text-sm text-brand hover:underline">{t.forgot}</Link>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="w-full rounded bg-brand py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {pending ? t.pending : t.submit}
      </button>
    </form>
  );
}