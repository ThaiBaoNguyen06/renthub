"use client";

import { useState, useTransition } from "react";
import { createResetLinkAction } from "../actions";

/** One-time link to set a new password (spec §8). Only visible here, right after creating it. */
export function ResetLink({ userId }: { userId: string }) {
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function create() {
    setError("");
    setCopied(false);
    startTransition(async () => {
      const result = await createResetLinkAction(userId);
      // The address the admin is using: local, preview or live site.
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
    <div className="space-y-3 text-sm">
      <p className="text-ink-muted">Trước khi gửi link, hãy gọi lại số điện thoại đã đăng ký để chắc chắn đúng là chủ tài khoản.</p>
      <button type="button" disabled={pending} onClick={create} className="min-h-11 rounded border border-line px-4 font-medium hover:bg-slate-50 disabled:opacity-50">
        {link ? "Tạo link khác" : "Tạo link đặt lại"}
      </button>
      {error && <p role="alert" className="text-red-600">{error}</p>}
      {link && (
        <div>
          <label htmlFor="reset-link" className="block font-medium">Link đặt lại mật khẩu</label>
          <div className="mt-1 flex gap-2">
            <input id="reset-link" readOnly value={link} onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded border border-line bg-slate-50 px-3 py-2" />
            <button type="button" onClick={copy} className="rounded border border-line px-4 py-2 font-medium hover:bg-slate-50">{copied ? "Đã sao chép" : "Sao chép"}</button>
          </div>
          <p className="mt-2 text-ink-muted">
            Dùng được một lần, trong 1 giờ. Chỉ gửi cho chủ tài khoản: ai có link cũng đặt được mật khẩu. Rời trang này sẽ không xem lại được link.
          </p>
        </div>
      )}
    </div>
  );
}
