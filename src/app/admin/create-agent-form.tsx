"use client";

import { useActionState } from "react";
import { createAgentAction, type CreateAgentState } from "./actions";

const initialState: CreateAgentState = {};

export function CreateAgentForm() {
  const [state, formAction, pending] = useActionState(createAgentAction, initialState);
  const err = (field: string) => state.errors?.[field]?.[0];

  return (
    <form action={formAction} className="mt-4 space-y-4">
      {state.success && <p className="rounded bg-brand-soft p-3 text-sm text-brand">{state.success}</p>}
      <Field label="Họ tên" name="name" error={err("name")} />
      <Field label="Email" name="email" type="email" error={err("email")} />
      <Field label="Số điện thoại (không bắt buộc)" name="phone" type="tel" error={err("phone")} />
      <Field label="Mật khẩu tạm" name="password" type="password" error={err("password")} />
      <button disabled={pending} className="w-full rounded bg-brand py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
        {pending ? "Đang tạo..." : "Tạo tài khoản môi giới"}
      </button>
    </form>
  );
}

function Field({ label, name, type = "text", error }: { label: string; name: string; type?: string; error?: string }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium">{label}</label>
      <input id={name} name={name} type={type} className="mt-1 w-full rounded border border-line px-3 py-2" />
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
