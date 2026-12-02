"use client";

import { useState } from "react";
import type { ListingFormState } from "../listings/actions";
import { ListingForm } from "../listings/[id]/listing-form";

/** Shows the facts (children) with an edit button; editing swaps them for the form, saving swaps back. */
export function EditListing({ action, wards, initial, isPublic, children }: {
  action: (prev: ListingFormState, formData: FormData) => Promise<ListingFormState>;
  wards: { id: number; name: string }[];
  initial: Record<string, string>;
  isPublic: boolean;
  children: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save(prev: ListingFormState, formData: FormData) {
    const result = await action(prev, formData);
    if (result.success) {
      setEditing(false);
      setSaved(true);
    }
    return result;
  }

  if (editing) {
    return (
      <div data-editing>
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">{isPublic ? "Tin đang đăng: lưu là trang công khai đổi ngay." : "Tin nháp: chưa hiển thị công khai."}</p>
          <button type="button" onClick={() => setEditing(false)} className="shrink-0 rounded-full border border-line px-4 py-1.5 text-sm font-semibold hover:bg-slate-50">
            Huỷ
          </button>
        </div>
        <ListingForm action={save} wards={wards} initial={initial} editable />
      </div>
    );
  }
  return (
    <>
      {children}
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => { setSaved(false); setEditing(true); }}
          className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Chỉnh sửa
        </button>
        {saved && <p role="status" className="text-sm text-green-700">Đã lưu thay đổi</p>}
      </div>
    </>
  );
}
