import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getMessages } from "@/lib/i18n/messages";
import { WithLocale } from "@/lib/i18n/server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Đăng nhập",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <WithLocale>
      {(locale) => {
        const t = getMessages(locale).login;
        return (
          <main className="mx-auto max-w-md p-6">
            <h1 className="text-2xl font-bold">{t.title}</h1>
            {/* LoginForm đọc ?registered=1 bằng useSearchParams, nên cần bọc Suspense */}
            <Suspense>
              <LoginForm locale={locale} />
            </Suspense>
            <p className="mt-6 text-sm text-ink-muted">
              {t.noAccount}{" "}
              <Link href="/register" className="font-semibold text-brand hover:underline">
                {t.register}
              </Link>
            </p>
          </main>
        );
      }}
    </WithLocale>
  );
}