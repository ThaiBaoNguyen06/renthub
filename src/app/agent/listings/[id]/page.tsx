import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { DashboardShell } from "@/components/dashboard-shell";
import { ListingStatusBadge } from "@/components/listing-status-badge";
import { canEditListing } from "@/domain/listing";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { MAX_IMAGES_PER_LISTING } from "@/lib/storage";
import { getListingForAgent } from "@/services/listing-service";
import { listWards } from "@/services/property-request-service";
import { listingIdSchema } from "@/validators/listing";
import { changeListingStatusAction, updateListingAction } from "../actions";
import { ListingForm } from "./listing-form";
import { PhotoManager } from "./photo-manager";

export const metadata: Metadata = { title: "Tin đăng", robots: { index: false } };

export default function AgentListingPage({ params }: PageProps<"/agent/listings/[id]">) {
  return (
    <DashboardShell title="Tin đăng">
      <AgentListing params={params} />
    </DashboardShell>
  );
}

async function AgentListing({ params }: { params: Promise<{ id: string }> }) {
  const agent = await requireRole("agent");
  const id = listingIdSchema.safeParse((await params).id);
  if (!id.success) notFound();

  const [listing, wards] = await Promise.all([getListingForAgent(agent, id.data), listWards()]);
  if (!listing) notFound(); // missing or managed by another agent

  const editable = canEditListing(listing.status);
  const initial = {
    propertyType: listing.propertyType,
    wardId: String(listing.wardId),
    title: listing.title,
    street: listing.street ?? "",
    monthlyPrice: String(listing.monthlyPrice),
    areaSqm: listing.areaSqm?.toString() ?? "",
    bedrooms: listing.bedrooms?.toString() ?? "",
    bathrooms: listing.bathrooms?.toString() ?? "",
    description: listing.description ?? "",
    depositMonths: listing.depositMonths?.toString() ?? "",
    minLeaseMonths: listing.minLeaseMonths?.toString() ?? "",
    furnishing: listing.furnishing ?? "",
    availableFrom: listing.availableFrom ?? "",
    amenities: listing.amenities.join(","),
  };

  return (
    <div className="mt-4">
      <Link href="/agent/listings" className="text-sm text-ink-muted hover:text-ink">← Tin đăng của tôi</Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">{listing.title}</h2>
        <ListingStatusBadge status={listing.status} />
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        Đường dẫn: /nha-cho-thue/{listing.slug}
        {listing.publishedAt && <> · Đăng lúc {formatDateTime(listing.publishedAt)}</>}
        {" · "}
        <Link href={`/agent/requests/${listing.propertyRequestId}`} className="underline hover:text-ink">Xem hồ sơ gốc</Link>
      </p>

      <StatusPanel listingId={listing.id} status={listing.status} missing={listing.missing} />

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <section>
          <h3 className="mb-4 font-semibold">Nội dung công khai</h3>
          {/* No `key` here: remounting after each save would wipe the "Đã lưu thay đổi" message.
              The action returns the saved values, so the form already shows them. */}
          <ListingForm
            action={updateListingAction.bind(null, listing.id)}
            wards={wards}
            initial={initial}
            editable={editable}
          />
        </section>
        <PhotoManager listingId={listing.id} photos={listing.images} editable={editable} max={MAX_IMAGES_PER_LISTING} />
      </div>
    </div>
  );
}

function StatusPanel({ listingId, status, missing }: { listingId: string; status: "draft" | "published" | "archived"; missing: string[] }) {
  const act = (a: "publish" | "archive" | "reopen") => changeListingStatusAction.bind(null, listingId, a);

  if (status === "draft") {
    return (
      <div className="mt-6 flex flex-wrap items-center gap-4 rounded border border-line p-4">
        <ActionButton action={act("publish")} label="Đăng tin" variant="primary" confirmText="Đăng tin này lên trang công khai?" />
        <p className="text-sm text-ink-muted">
          {missing.length === 0 ? "Đã đủ thông tin, có thể đăng." : <>Còn thiếu: <span className="font-medium text-amber-800">{missing.join(", ")}</span></>}
        </p>
      </div>
    );
  }
  if (status === "published") {
    return (
      <div className="mt-6 flex flex-wrap items-center gap-4 rounded border border-line p-4">
        <ActionButton action={act("archive")} label="Gỡ tin" variant="danger" confirmText="Gỡ tin khỏi trang công khai?" />
        <p className="text-sm text-ink-muted">Tin đang hiển thị công khai. Muốn sửa nội dung, hãy gỡ tin rồi mở lại thành nháp.</p>
      </div>
    );
  }
  return (
    <div className="mt-6 flex flex-wrap items-center gap-4 rounded border border-line p-4">
      <ActionButton action={act("reopen")} label="Mở lại thành nháp" />
      <p className="text-sm text-ink-muted">Tin đã gỡ, không hiển thị công khai.</p>
    </div>
  );
}
