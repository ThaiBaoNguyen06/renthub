"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { confirmUploadAction, deleteImageAction, reorderImagesAction, requestUploadAction } from "../actions";

type Photo = { id: string; url: string };

const MAX_SIDE = 1920;
const QUALITY = 0.82;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = ["image/jpeg", "image/png", "image/webp"];

/** Shrink to ≤1920px and re-encode as WebP before upload: phone photos are often 5–10 MB. */
async function compress(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", QUALITY));
    // Some browsers can't encode WebP and return PNG instead; keep whichever is smaller.
    if (blob && ACCEPT.includes(blob.type) && blob.size < file.size) return blob;
  } catch {
    // Not decodable here: fall through and let the server-side checks decide.
  }
  return file;
}

export function PhotoManager({ listingId, photos, editable, max }: {
  listingId: string; photos: Photo[]; editable: boolean; max: number;
}) {
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = pending || progress !== null;

  async function uploadOne(file: File): Promise<string | null> {
    if (!ACCEPT.includes(file.type)) return `${file.name}: chỉ nhận ảnh JPG, PNG hoặc WebP`;
    const blob = await compress(file);
    if (blob.size > MAX_BYTES) return `${file.name}: ảnh quá lớn (tối đa 5 MB)`;

    const signed = await requestUploadAction(listingId, { contentType: blob.type, size: blob.size });
    if ("error" in signed) return signed.error ?? "Không tải được ảnh";

    const res = await fetch(signed.url, { method: "PUT", body: blob, headers: { "Content-Type": blob.type } });
    if (!res.ok) return `${file.name}: tải lên thất bại, vui lòng thử lại`;

    const confirmed = await confirmUploadAction(listingId, signed.path);
    return confirmed.error ?? null;
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = [...files].slice(0, Math.max(0, max - photos.length));
    if (list.length < files.length) setError(`Tối đa ${max} ảnh cho một tin`);
    const errors: string[] = [];
    for (const [i, file] of list.entries()) {
      setProgress(`Đang tải ảnh ${i + 1}/${list.length}...`);
      const e = await uploadOne(file);
      if (e) errors.push(e);
    }
    setProgress(null);
    if (errors.length) setError(errors.join(" · "));
    if (inputRef.current) inputRef.current.value = "";
  }

  function run(task: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const r = await task();
      if (r.error) setError(r.error);
    });
  }

  function move(from: number, to: number) {
    const ids = photos.map((p) => p.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    run(() => reorderImagesAction(listingId, ids));
  }

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Ảnh ({photos.length}/{max})</h3>
        {editable && photos.length < max && (
          <label className={`cursor-pointer rounded border border-line px-3 py-1.5 text-sm font-medium hover:bg-slate-50 ${busy ? "pointer-events-none opacity-50" : ""}`}>
            + Thêm ảnh
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT.join(",")}
              multiple
              className="sr-only"
              disabled={busy}
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-muted">Ảnh đầu tiên là ảnh bìa. JPG, PNG hoặc WebP, ảnh lớn được tự thu nhỏ.</p>

      {progress && <p role="status" className="mt-3 text-sm text-blue-700">{progress}</p>}
      {error && <p role="alert" className="mt-3 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {photos.length === 0 ? (
        <p className="mt-4 rounded border border-dashed border-line p-8 text-center text-sm text-ink-muted">
          Chưa có ảnh. Cần ít nhất 1 ảnh để đăng tin.
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.id} className="overflow-hidden rounded border border-line">
              <div className="relative aspect-[4/3] bg-slate-100">
                <Image src={p.url} alt={`Ảnh ${i + 1}`} fill sizes="(min-width: 640px) 220px, 45vw" className="object-cover" />
                {i === 0 && (
                  <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-xs font-semibold text-white">Ảnh bìa</span>
                )}
              </div>
              {editable && (
                <div className="flex items-center justify-between gap-1 p-1.5 text-sm">
                  <div className="flex gap-1">
                    <IconBtn label="Chuyển lên trước" disabled={busy || i === 0} onClick={() => move(i, i - 1)}>←</IconBtn>
                    <IconBtn label="Chuyển ra sau" disabled={busy || i === photos.length - 1} onClick={() => move(i, i + 1)}>→</IconBtn>
                  </div>
                  {i !== 0 && (
                    <button type="button" disabled={busy} onClick={() => move(i, 0)} className="rounded px-1.5 py-1 text-xs hover:bg-slate-100 disabled:opacity-40">
                      Đặt làm bìa
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => confirm("Xoá ảnh này?") && run(() => deleteImageAction(listingId, p.id))}
                    className="rounded px-1.5 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                  >
                    Xoá
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function IconBtn({ label, disabled, onClick, children }: {
  label: string; disabled: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      className="h-7 w-7 rounded hover:bg-slate-100 disabled:opacity-30">
      {children}
    </button>
  );
}
