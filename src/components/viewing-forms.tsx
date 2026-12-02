"use client";

import { useActionState, useState } from "react";
import type { ViewingFormState } from "@/app/viewing-actions";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import type { ActionState } from "./action-button";

const field = "mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-base focus:border-ink focus:outline-none";

export type BookableDay = { date: string; label: string; times: string[] };

/**
 * Pick a day and a time. `phone`: ask for it, pre-filled (first contact on this listing);
 * `withNote`: booking by the Client. The Agent proposing another time needs neither.
 */
export function ViewingForm({ action, days, phone, withNote = false, submitLabel, locale = DEFAULT_LOCALE }: {
  action: (prev: ViewingFormState, formData: FormData) => Promise<ViewingFormState>;
  days: BookableDay[]; phone?: string; withNote?: boolean; submitLabel: string; locale?: Locale;
}) {
  const t = getMessages(locale).viewing;
  const [state, formAction, pending] = useActionState(action, {});
  const [date, setDate] = useState(days[0]?.date ?? "");
  const [time, setTime] = useState("");
  const times = days.find((d) => d.date === date)?.times ?? [];
  const error = (name: keyof NonNullable<ViewingFormState["errors"]>) =>
    state.errors?.[name] && <span role="alert" className="text-sm text-red-600">{state.errors[name][0]}</span>;

  return (
    <form action={formAction} className="mt-4 space-y-3" noValidate>
      <div className="grid grid-cols-[3fr_2fr] gap-3">
        <label className="block">
          <span className="text-sm font-medium">{t.day}</span>
          <select name="date" value={date} onChange={(e) => setDate(e.target.value)} className={field}>
            {days.map((d) => <option key={d.date} value={d.date}>{d.label}</option>)}
          </select>
          {error("date")}
        </label>
        <label className="block">
          <span className="text-sm font-medium">{t.time}</span>
          {/* Another day may not offer the time picked before: fall back to "choose" */}
          <select
            name="time"
            value={times.includes(time) ? time : ""}
            onChange={(e) => setTime(e.target.value)}
            aria-invalid={!!state.errors?.time}
            className={field}
          >
            <option value="">{t.chooseTime}</option>
            {times.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
          {error("time")}
        </label>
      </div>
      {phone !== undefined && (
        <label className="block">
          <span className="text-sm font-medium">{t.phone}</span>
          <input
            name="contactPhone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="09xxxxxxxx"
            defaultValue={state.values?.contactPhone ?? phone}
            aria-invalid={!!state.errors?.contactPhone}
            className={field}
          />
          {error("contactPhone")}
        </label>
      )}
      {withNote && (
        <label className="block">
          <span className="text-sm font-medium">{t.note}</span>
          <textarea name="note" rows={2} maxLength={500} placeholder={t.notePlaceholder} defaultValue={state.values?.note} className={field} />
          {error("note")}
        </label>
      )}
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button
        disabled={pending}
        className="block min-h-11 w-full rounded-full bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
      >
        {pending ? t.sending : submitLabel}
      </button>
    </form>
  );
}

/** Agent declines or cancels: the Client reads the reason. */
export function ViewingReasonForm({ action, submitLabel }: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>; submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [reason, setReason] = useState(""); // controlled: React clears the form after an action, even a failed one
  return (
    <form action={formAction} className="mt-4 space-y-3">
      <label className="block">
        <span className="text-sm font-medium">Lý do (người thuê sẽ đọc được)</span>
        <textarea name="reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className={field} />
      </label>
      {state.message && <p role="alert" className="text-sm text-red-600">{state.message}</p>}
      <button disabled={pending} className="min-h-11 rounded-full border border-red-200 px-5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
        {pending ? "Đang xử lý..." : submitLabel}
      </button>
    </form>
  );
}
