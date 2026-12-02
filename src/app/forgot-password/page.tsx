import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/lib/i18n/messages";
import { WithLocale } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Quên mật khẩu", robots: { index: false } };

// No email form on purpose: links come from the admin until RentHub can send email (spec §8).
export default function ForgotPasswordPage() {
  const phone = process.env.SUPPORT_PHONE?.replace(/\D/g, "");
  return (
    <WithLocale>
      {(locale) => {
        const t = getMessages(locale).password;
        return (
          <main className="mx-auto max-w-md p-6">
            <h1 className="text-2xl font-bold">{t.forgotTitle}</h1>
            <p className="mt-4">{t.forgotText}</p>
            {phone ? (
              <div className="mt-4 flex flex-wrap gap-3">
                <a href={`tel:${phone}`} className="rounded bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover">{t.call(phone)}</a>
                <a href={`https://zalo.me/${phone}`} target="_blank" rel="noopener noreferrer" className="rounded border border-line px-4 py-2 font-medium hover:bg-slate-50">
                  {t.zalo}
                </a>
              </div>
            ) : (
              <p className="mt-4 rounded bg-slate-50 p-3 text-sm">{t.noContact}</p>
            )}
            <ol className="mt-6 list-decimal space-y-2 pl-5 text-sm text-ink-muted">
              {t.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-brand hover:underline">{t.backToLogin}</Link>
          </main>
        );
      }}
    </WithLocale>
  );
}
