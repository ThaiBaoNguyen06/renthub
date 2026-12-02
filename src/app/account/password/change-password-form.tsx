"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PasswordField } from "@/components/password-field";
import { changePasswordAction, type ChangePasswordState } from "./actions";

export function ChangePasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [state, setState] = useState<ChangePasswordState>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? "");
    setPending(true);
    setState({});
    try {
      const result = await changePasswordAction({ current: value("current"), password: value("password"), confirm: value("confirm") });
      if (result.ok) {
        // The change ended every login, this one too: log in again here with the new password.
        const login = await signIn("credentials", { email, password: value("password"), redirect: false });
        if (!login?.ok || login.error) return router.push("/login?reset=1");
        form.reset();
      }
      setState(result);
    } catch {
      setState({ message: "Chưa đổi được mật khẩu, vui lòng kiểm tra mạng và thử lại" });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      {state.ok && <p role="status" className="rounded bg-brand-soft p-3 text-sm text-brand">Đã đổi mật khẩu.</p>}
      <PasswordField label="Mật khẩu hiện tại" name="current" autoComplete="current-password" error={state.errors?.current?.[0]} />
      <PasswordField label="Mật khẩu mới" name="password" autoComplete="new-password" error={state.errors?.password?.[0]} />
      <PasswordField label="Nhập lại mật khẩu mới" name="confirm" autoComplete="new-password" error={state.errors?.confirm?.[0]} />
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button disabled={pending} className="rounded bg-brand px-6 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {pending ? "Đang đổi..." : "Đổi mật khẩu"}
      </button>
    </form>
  );
}
