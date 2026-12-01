import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/lib/i18n/messages";
import { WithLocale } from "@/lib/i18n/server";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = {
  title: "Đăng ký | RentHub",
  robots: { index: false }, // trang tài khoản không cần lên Google
};

export default function RegisterPage() {
  return (
    <WithLocale>
      {(locale) => {
        const t = getMessages(locale).register;
        return (
          <main className="mx-auto max-w-md p-6">
            <h1 className="text-2xl font-bold">{t.title}</h1>
            <RegisterForm locale={locale} />
            <p className="mt-6 text-sm text-ink-muted">
              {t.haveAccount}{" "}
              <Link href="/login" className="font-semibold text-brand hover:underline">
                {t.login}
              </Link>
            </p>
          </main>
        );
      }}
    </WithLocale>
  );
}
