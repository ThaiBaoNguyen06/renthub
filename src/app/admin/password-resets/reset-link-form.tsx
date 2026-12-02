"use client";

import { useState, useTransition } from "react";
import { ROLE_LABEL } from "@/lib/labels";
import { createResetLinkAction, findAccountAction, type FoundAccount } from "./actions";

/** Step 1: find the account and see who it is. Step 2: create the link. */
export function ResetLinkForm() {
  const [account, setAccount] = useState<FoundAccount | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function find(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setAccount(null);
    setLink("");
    setError("");
    startTransition(async () => {
      const result = await findAccountAction(email);
      setAccount(result.account ?? null);
      setError(result.error ?? "");
    });
  }

  function create(email: string) {
    setError("");
    setCopied(false);
    startTransition(async () => {
      const result = await createResetLinkAction(email);
      setLink(result.path ? window.location.origin + result.path : "");
      setError(result.error ?? "");
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("Không sao chép được, hãy chọn link và sao chép bằng tay");
    }
  }

  return (
    <>
      <form onSubmit={find} className="mt-6 flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <label htmlFor="email" className="block text-sm font-medium">Email tài khoản</label>
          <input id="email" name="email" type="email" required autoComplete="off" className="mt-1 w-full rounded border border-line px-3 py-2" />
        </div>
        <button disabled={pending} className="rounded border border-line px-4 py-2 font-medium hover:bg-slate-50 disabled:opacity-50">Tìm tài khoản</button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

      {account && (
        <section aria-label="Tài khoản tìm thấy" className="mt-6 rounded border border-line p-4">
          <p className="font-medium">{account.name} <span className="text-sm font-normal text-ink-muted">· {ROLE_LABEL[account.role as keyof typeof ROLE_LABEL]}</span></p>
          <p className="text-sm text-ink-muted">
            {account.email} · {account.phone ? <a href={`tel:${account.phone}`} className="text-ink hover:underline">{account.phone}</a> : "chưa có số điện thoại"}
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() => create(account.email)}
            className="mt-4 rounded bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {link ? "Tạo link khác" : "Tạo link đặt lại"}
          </button>

          {link && (
            <div className="mt-4">
              <label htmlFor="reset-link" className="block text-sm font-medium">Link đặt lại mật khẩu</label>
              <div className="mt-1 flex gap-2">
                <input id="reset-link" readOnly value={link} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded border border-line bg-slate-50 px-3 py-2 text-sm" />
                <button type="button" onClick={copy} className="rounded border border-line px-4 py-2 text-sm font-medium hover:bg-slate-50">{copied ? "Đã sao chép" : "Sao chép"}</button>
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                Dùng được một lần, trong 1 giờ. Chỉ gửi cho chủ tài khoản: ai có link cũng đặt được mật khẩu. Rời trang này sẽ không xem lại được link.
              </p>
            </div>
          )}
        </section>
      )}
    </>
  );
}
