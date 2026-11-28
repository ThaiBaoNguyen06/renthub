"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { ButtonState } from "../actions";

type BoundAction = (prev: ButtonState) => Promise<ButtonState>;

type Props = {
  editHref: string | null;
  resubmit: BoundAction | null;
  cancel: BoundAction | null;
};

export function RequestButtons({ editHref, resubmit, cancel }: Props) {
  return (
    <div className="mt-6 flex flex-wrap items-start gap-3">
      {editHref && (
        <Link href={editHref} className="rounded border border-line px-4 py-2 font-medium hover:bg-slate-50">Sửa hồ sơ</Link>
      )}
      {resubmit && <ActionButton action={resubmit} label="Gửi lại cho môi giới" primary />}
      {cancel && <ActionButton action={cancel} label="Huỷ hồ sơ" confirmText="Bạn chắc chắn muốn huỷ hồ sơ này? Không thể hoàn tác." />}
    </div>
  );
}

function ActionButton({ action, label, primary, confirmText }: {
  action: BoundAction; label: string; primary?: boolean; confirmText?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
      action={formAction}
      onSubmit={(e) => { if (confirmText && !confirm(confirmText)) e.preventDefault(); }}
    >
      <button
        disabled={pending}
        className={primary
          ? "rounded bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          : "rounded border border-red-200 px-4 py-2 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"}
      >
        {pending ? "Đang xử lý..." : label}
      </button>
      {state.message && <p role="alert" className="mt-1 text-sm text-red-600">{state.message}</p>}
    </form>
  );
}
