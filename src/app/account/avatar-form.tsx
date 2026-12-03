"use client";

import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { AVATAR_SIZE } from "@/lib/avatar";
import { removeAvatarAction, setAvatarAction } from "./avatar-actions";

/** Cuts the middle square and shrinks it. Re-encoding also drops hidden photo data such as the GPS position. */
async function toSquareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = AVATAR_SIZE;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff"; // transparent PNGs would turn black
  g.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  g.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.85));
}

export function AvatarForm({ name, path }: { name: string; path: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function upload(file: File) {
    setError("");
    start(async () => {
      let photo: Blob;
      try {
        photo = await toSquareJpeg(file);
      } catch {
        return setError("Không đọc được ảnh này. Hãy chọn ảnh JPG, PNG hoặc WebP.");
      }
      const form = new FormData();
      form.set("file", photo, "avatar.jpg");
      const result = await setAvatarAction(form).catch(() => ({ error: "Không tải được ảnh, vui lòng thử lại" }));
      if (result.error) setError(result.error);
    });
  }

  function remove() {
    setError("");
    start(async () => {
      const result = await removeAvatarAction().catch(() => ({ error: "Không xoá được ảnh, vui lòng thử lại" }));
      if (result.error) setError(result.error);
    });
  }

  return (
    <section aria-labelledby="avatar-title" className="mt-6 flex items-center gap-5">
      <Avatar name={name} path={path} className="h-24 w-24 text-3xl" />
      <div>
        <h2 id="avatar-title" className="font-semibold">Ảnh đại diện</h2>
        <p className="mt-1 text-sm text-ink-muted">Ảnh được cắt vuông ở giữa.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Chọn ảnh đại diện" className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // choosing the same file again must work
              if (file) upload(file);
            }}
          />
          <button type="button" disabled={pending} onClick={() => input.current?.click()} className="min-h-11 rounded bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
            {pending ? "Đang xử lý..." : path ? "Đổi ảnh" : "Tải ảnh lên"}
          </button>
          {path && (
            <button type="button" disabled={pending} onClick={remove} className="min-h-11 rounded border border-line px-4 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
              Xoá ảnh
            </button>
          )}
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      </div>
    </section>
  );
}
