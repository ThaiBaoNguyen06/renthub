"use client";

import { useActionState } from "react";
import { PasswordField } from "@/components/password-field";
import type { ResetState } from "./actions";

export function ResetForm({ action, email, text }: {
  action: (prev: ResetState, formData: FormData) => Promise<ResetState>;
  email: string;
  text: { password: string; confirm: string; submit: string; pending: string; invalid: string; rateLimited: string };
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="mt-6 space-y-4">
      {/* Lets password managers save the new password under the right account. The server ignores it. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField label={text.password} name="password" autoComplete="new-password" error={state.errors?.password?.[0]} />
      <PasswordField label={text.confirm} name="confirm" autoComplete="new-password" error={state.errors?.confirm?.[0]} />
      {state.code && <p role="alert" className="text-sm text-red-600">{state.code === "invalid" ? text.invalid : text.rateLimited}</p>}
      <button disabled={pending} className="w-full rounded bg-brand py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {pending ? text.pending : text.submit}
      </button>
    </form>
  );
}
