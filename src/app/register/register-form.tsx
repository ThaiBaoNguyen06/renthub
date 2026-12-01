"use client"; // cần useActionState, một hook chạy trên trình duyệt

import { useActionState } from "react";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { registerAction, type RegisterState } from "./actions";

const initialState: RegisterState = {};

export function RegisterForm({ locale = DEFAULT_LOCALE }: { locale?: Locale }) {
  const t = getMessages(locale).register;
  const [state, formAction, pending] = useActionState(registerAction, initialState);
  const err = (field: string) =>
    field === "email" && state.code === "EMAIL_TAKEN" ? t.emailTaken : state.errors?.[field]?.[0];

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <Field label={t.name} name="name" error={err("name")} />
      <Field label={t.email} name="email" type="email" error={err("email")} />
      <Field label={t.phone} name="phone" type="tel" error={err("phone")} />
      <Field label={t.password} name="password" type="password" error={err("password")} />

      <fieldset>
        <legend className="text-sm font-medium">{t.youAre}</legend>
        <label className="mr-4"><input type="radio" name="role" value="client" defaultChecked /> {t.client}</label>
        <label><input type="radio" name="role" value="host" /> {t.host}</label>
        {err("role") && <p className="text-sm text-red-600">{err("role")}</p>}
      </fieldset>

      {state.code === "RATE_LIMITED" && <p role="alert" className="text-sm text-red-600">{t.rateLimited}</p>}
      <button disabled={pending} className="w-full rounded bg-teal-700 py-2 text-white disabled:opacity-50">
        {pending ? t.pending : t.submit}
      </button>
    </form>
  );
}

function Field({ label, name, type = "text", error }: {
  label: string; name: string; type?: string; error?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      <input id={name} name={name} type={type} className="mt-1 w-full rounded border px-3 py-2" />
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
