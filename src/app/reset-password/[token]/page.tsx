import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getMessages } from "@/lib/i18n/messages";
import { getLocale } from "@/lib/i18n/server";
import { getResetAccount } from "@/services/password-service";
import { resetTokenSchema } from "@/validators/auth";
import { resetPasswordAction } from "./actions";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Đặt mật khẩu mới", robots: { index: false }, referrer: "no-referrer" };

type Props = PageProps<"/reset-password/[token]">;

export default function ResetPasswordPage({ params }: Props) {
  return (
    <main className="mx-auto max-w-md p-6">
      <Suspense fallback={<p className="text-ink-muted">...</p>}>
        <Reset params={params} />
      </Suspense>
    </main>
  );
}

// Opening the page never uses the link up: Zalo and others open links to draw a preview.
async function Reset({ params }: Pick<Props, "params">) {
  await connection();
  const t = getMessages(await getLocale()).password;
  const token = resetTokenSchema.safeParse((await params).token);
  const account = token.success ? await getResetAccount(token.data) : null;

  if (!token.success || !account) {
    return (
      <>
        <h1 className="text-2xl font-bold">{t.invalidTitle}</h1>
        <p className="mt-4">{t.invalidText}</p>
        <Link href="/forgot-password" className="mt-6 inline-block font-semibold text-brand hover:underline">{t.askAgain}</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold">{t.resetTitle}</h1>
      <p className="mt-2 text-sm text-ink-muted">{t.resetFor} <b className="text-ink">{account.email}</b></p>
      <ResetForm
        action={resetPasswordAction.bind(null, token.data)}
        email={account.email}
        text={{
          password: t.newPassword, confirm: t.confirm, submit: t.save, pending: t.saving,
          invalid: t.invalidText, rateLimited: t.rateLimited,
        }}
      />
    </>
  );
}
