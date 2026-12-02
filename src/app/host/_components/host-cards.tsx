import Link from "next/link";
import { Cover } from "@/app/agent/_components/request-card";
import { ListingStatusBadge } from "@/components/listing-status-badge";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { formatDate, formatPriceVnd } from "@/lib/format";
import type { HostRequest } from "@/services/property-request-service";
import { RequestProgress } from "./request-progress";

/** The public listing made from a request, with how much interest it gets (numbers only, spec §4). */
export function HostListingCard({ request }: { request: HostRequest }) {
  const { listing } = request;
  if (!listing) return null;
  return (
    <article className="overflow-hidden rounded-2xl border border-line">
      <div className="relative aspect-[4/3]">
        <Cover path={listing.coverPath} type={request.propertyType} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw" />
      </div>
      <div className="p-4">
        <ListingStatusBadge status={listing.status} />
        <h3 className="mt-2 font-semibold">{listing.title}</h3>
        <p className="text-sm text-ink-muted">{request.wardName}</p>
        <p className="mt-1"><span className="font-semibold">{formatPriceVnd(listing.monthlyPrice)}</span> / tháng</p>
        <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
          <div>
            <dt className="text-ink-muted">Người liên hệ</dt>
            <dd className="text-xl font-semibold tabular-nums">{request.enquirers}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Người lưu tin</dt>
            <dd className="text-xl font-semibold tabular-nums">{request.saves}</dd>
          </div>
        </dl>
        {listing.status === "published" && (
          <Link href={`/nha-cho-thue/${listing.slug}`} className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">
            Xem trên web →
          </Link>
        )}
      </div>
    </article>
  );
}

export function AgentContact({ agent }: { agent: NonNullable<HostRequest["agent"]> }) {
  return (
    <section className="rounded-2xl border border-line p-4">
      <h3 className="text-sm text-ink-muted">Môi giới phụ trách</h3>
      <p className="mt-1 font-semibold">{agent.name}</p>
      {agent.phone
        ? <a href={`tel:${agent.phone}`} className="mt-1 inline-block font-semibold text-brand hover:underline">{agent.phone}</a>
        : <p className="mt-1 text-sm text-ink-muted">Môi giới chưa cập nhật số điện thoại.</p>}
    </section>
  );
}

export function RequestList({ requests }: { requests: HostRequest[] }) {
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line">
      {requests.map((r) => (
        <li key={r.id} className="relative p-4 hover:bg-slate-50">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {/* The link covers the whole row (after:inset-0). */}
              <Link href={`/host/requests/${r.id}`} className="font-medium after:absolute after:inset-0">{r.title}</Link>
              <p className="text-sm text-ink-muted">
                {r.wardName} · {formatPriceVnd(r.monthlyPrice)}/tháng · gửi {formatDate(r.submittedAt)}
                {r.agent && ` · môi giới ${r.agent.name}`}
              </p>
            </div>
            <RequestStatusBadge status={r.status} />
          </div>
          <RequestProgress status={r.status} listingStatus={r.listingStatus} />
        </li>
      ))}
    </ul>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed border-line p-8 text-center text-ink-muted">{text}</p>;
}
