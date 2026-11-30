import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { ListingCard } from "@/components/listing-card";
import { SaveButton } from "@/components/save-button";
import { requireRole } from "@/lib/auth";
import { listSavedListings } from "@/services/saved-listing-service";

export const metadata: Metadata = { title: "Tin đã lưu", robots: { index: false } };

export default function SavedPage() {
  return (
    <DashboardShell title="Tin đã lưu">
      <SavedList />
    </DashboardShell>
  );
}

async function SavedList() {
  const client = await requireRole("client");
  const { available, unavailable } = await listSavedListings(client);

  if (available.length === 0 && unavailable.length === 0) {
    return (
      <div className="mt-6">
        <p className="text-ink-muted">Bạn chưa lưu tin nào. Bấm biểu tượng trái tim trên tin đăng để lưu lại xem sau.</p>
        <Link href="/thue-nha-quan-7" className="mt-4 inline-block font-semibold text-brand hover:underline">Tìm nhà ngay →</Link>
      </div>
    );
  }

  return (
    <>
      <ul className="mt-6 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {available.map((l) => (
          <li key={l.id}><ListingCard listing={l} /></li>
        ))}
      </ul>

      {unavailable.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold">Tin không còn hiển thị</h2>
          <p className="text-sm text-ink-muted">Các tin này đã được gỡ hoặc đang được môi giới chỉnh sửa.</p>
          <ul className="mt-3 divide-y divide-line rounded border border-line">
            {unavailable.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-4 px-4 py-2">
                <span className="truncate text-ink-muted">{l.title}</span>
                <SaveButton listingId={l.id} title={l.title} variant="plain" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
