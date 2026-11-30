"use client";

import { useActionState } from "react";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import type { EnquiryFormState } from "./actions";

type FormAction = (prev: EnquiryFormState, formData: FormData) => Promise<EnquiryFormState>;

export function EnquiryForm({ action, defaultPhone, locale = DEFAULT_LOCALE }: { action: FormAction; defaultPhone: string; locale?: Locale }) {
  const t = getMessages(locale).enquiry;
  const [state, formAction, pending] = useActionState(action, {});
  const field = "mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm focus:border-ink focus:outline-none";

  return (
    <form action={formAction} className="mt-4 space-y-3" noValidate>
      <label className="block">
        <span className="text-sm font-medium">{t.message}</span>
        <textarea
          name="message"
          rows={4}
          required
          minLength={10}
          maxLength={1000}
          defaultValue={state.values?.message ?? t.defaultMessage}
          aria-invalid={!!state.errors?.message}
          className={field}
        />
        {state.errors?.message && <span role="alert" className="text-sm text-red-600">{state.errors.message[0]}</span>}
      </label>
      <label className="block">
        <span className="text-sm font-medium">{t.phone}</span>
        <input
          name="contactPhone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          required
          defaultValue={state.values?.contactPhone ?? defaultPhone}
          placeholder="09xxxxxxxx"
          aria-invalid={!!state.errors?.contactPhone}
          className={field}
        />
        {state.errors?.contactPhone && <span role="alert" className="text-sm text-red-600">{state.errors.contactPhone[0]}</span>}
      </label>
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button
        disabled={pending}
        className="block w-full rounded-full bg-brand py-3 text-center font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? t.sending : t.send}
      </button>
      <p className="text-xs text-ink-muted">{t.phoneNote}</p>
    </form>
  );
}
