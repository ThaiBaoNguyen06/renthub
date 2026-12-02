import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ListingStatusBadge } from "@/components/listing-status-badge";
import { amenityNames, formatOffer, ReasonBanner, RequestHistory } from "@/components/request-details";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { canEditListing } from "@/domain/listing";
import { canTransition, type Actor } from "@/domain/property-request";
import { formatDate } from "@/lib/format";
import { FURNISHING_LABEL, PROPERTY_TYPE_LABEL } from "@/lib/labels";
import { findListingIdForRequest, getListingForAgent } from "@/services/listing-service";
import { getRequestForAgent } from "@/services/property-request-service";
import { createListingAction, updateListingAction } from "../listings/actions";
import { claimRequestAction, rejectRequestAction, saveAgentNotesAction } from "../requests/actions";
import { NotesForm, ReasonForm } from "../requests/[id]/review-forms";
import { ClaimForm } from "./claim-form";
import { EditListing } from "./edit-listing";
import { listingFormValues } from "./listing-form-values";
import { Cover } from "./request-card";

const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
const pill = "rounded-full border border-line px-5 py-2 text-sm font-semibold hover:bg-slate-50";
const pillPrimary = "rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50";

/**
 * Everything about one request, in three columns. Once it has a listing, the panel shows and edits
 * the listing; the Host's original stays on the request page.
 */
export async function RequestPanel({ agent, requestId, wards, focusReject = false, focusClaim = false }: {
  agent: Actor; requestId: string; wards: { id: number; name: string }[]; focusReject?: boolean; focusClaim?: boolean;
}) {
  const [request, listingId] = await Promise.all([getRequestForAgent(agent, requestId), findListingIdForRequest(agent, requestId)]);
  if (!request) return null; // missing, or another agent took it
  const listing = listingId ? await getListingForAgent(agent, listingId) : null;

  const now = listing ?? request;
  const mine = request.assignedAgentId === agent.id;
  const facts: [string, string | null][] = [
    ["Giá thuê", vnd(now.monthlyPrice)],
    ["Diện tích", now.areaSqm ? `${now.areaSqm} m²` : null],
    ["Giá / m²", now.areaSqm ? vnd(Math.round(now.monthlyPrice / now.areaSqm)) : null],
    ["Phòng ngủ", now.bedrooms?.toString() ?? null],
    ["Phòng tắm", now.bathrooms?.toString() ?? null],
    ["Cọc", now.depositMonths != null ? `${now.depositMonths} tháng` : null],
    ["Thuê tối thiểu", now.minLeaseMonths != null ? `${now.minLeaseMonths} tháng` : null],
    ["Nội thất", now.furnishing ? FURNISHING_LABEL[now.furnishing] : null],
    ["Chủ nhà đề xuất hoa hồng", request.commissionOfferPercent != null ? formatOffer(request.monthlyPrice, request.commissionOfferPercent) : null],
    ["Hoa hồng của bạn", request.commissionAmount != null ? vnd(request.commissionAmount) : null],
  ];
  const summary = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Gửi ngày {formatDate(request.submittedAt)}</p>
      <h2 className="mt-1 text-xl font-semibold">{now.title}</h2>
      <p className="mt-1 text-ink-muted">
        {PROPERTY_TYPE_LABEL[now.propertyType]} · {listing?.street ? `${listing.street}, ` : ""}phường {now.wardName}
      </p>
      <dl className="mt-4 flex flex-wrap gap-2">
        {facts.map(([label, value]) => value && (
          <div key={label} className="rounded-xl bg-slate-50 px-3 py-2">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {now.amenities.length > 0 && <p className="mt-4 text-sm"><span className="font-semibold">Tiện ích:</span> {amenityNames(now.amenities)}</p>}
      {now.description && <p className="mt-4 line-clamp-4 whitespace-pre-line text-sm text-ink-muted">{now.description}</p>}
    </>
  );

  return (
    <section aria-label={`Chi tiết: ${now.title}`} className="grid gap-8 rounded-3xl border border-line bg-white p-5 shadow-pill md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
      <div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-100">
          <Cover path={listing?.images[0]?.path ?? null} type={now.propertyType} sizes="(min-width: 1024px) 28vw, 90vw" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <RequestStatusBadge status={request.status} />
          {listing && <ListingStatusBadge status={listing.status} />}
        </div>
        <ReasonBanner status={request.status} history={request.history} />
      </div>

      <div className="min-w-0">
        {listing && canEditListing(listing.status) ? (
          <EditListing
            action={updateListingAction.bind(null, listing.id)}
            wards={wards}
            initial={listingFormValues(listing)}
            isPublic={listing.status === "published"}
          >
            {summary}
          </EditListing>
        ) : summary}
        {request.hostNotes && (
          <div className="mt-6">
            <h3 className="text-sm font-semibold">Ghi chú của chủ nhà</h3>
            <p className="mt-1 whitespace-pre-line text-sm text-ink-muted">{request.hostNotes}</p>
          </div>
        )}
        {mine && <div className="mt-6"><NotesForm action={saveAgentNotesAction.bind(null, request.id)} defaultValue={request.agentNotes ?? ""} /></div>}
      </div>

      <div className="min-w-0 space-y-5 text-sm md:col-span-2 lg:col-span-1">
        <div>
          <h3 className="font-semibold">Chủ nhà</h3>
          {request.host ? (
            <p className="mt-1">
              {request.host.name}
              <span className="block break-words text-ink-muted">{request.host.email}</span>
              {request.host.phone && <a href={`tel:${request.host.phone}`} className="font-medium text-brand hover:underline">{request.host.phone}</a>}
            </p>
          ) : <p className="mt-1 text-ink-muted">Chấp nhận hồ sơ để xem tên và liên hệ của chủ nhà.</p>}
        </div>
        <div className="rounded-xl border border-dashed border-amber-600 bg-amber-50 p-3">
          <p className="text-amber-800">Địa chỉ đầy đủ, không hiện công khai</p>
          <p className="mt-0.5 font-medium">{request.addressLine}</p>
        </div>
        <RequestHistory history={request.history} />

        {canTransition(request, "claim", agent).ok ? (
          <div className="space-y-3">
            <ClaimForm
              key={`claim-${focusClaim}`}
              action={claimRequestAction.bind(null, request.id)}
              monthlyPrice={request.monthlyPrice}
              offerPercent={request.commissionOfferPercent}
              label="Chấp nhận"
              autoFocus={focusClaim}
            />
            <ReasonForm
              key={String(focusReject)}
              action={rejectRequestAction.bind(null, request.id)}
              label="Không chấp nhận"
              placeholder="Lý do (chủ nhà sẽ thấy)"
              danger
              autoFocus={focusReject}
            />
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {request.status === "approved" && !listing && (
              <ActionButton action={createListingAction.bind(null, request.id)} label="Tạo tin đăng" className={pillPrimary} />
            )}
            {listing && <Link href={`/agent/listings/${listing.id}`} className={pill}>Quản lý tin và ảnh</Link>}
            <Link href={`/agent/requests/${request.id}`} className={request.status === "accepted" ? pillPrimary : pill}>
              {request.status === "accepted" ? "Xem xét và duyệt" : "Hồ sơ gốc"}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
