import Image from "next/image";
import Link from "next/link";
import type { ViewingSide } from "@/domain/viewing";
import type { ViewingRow } from "@/services/viewing-service";
import { HomeIcon } from "./icons";
import { ViewingInfo } from "./viewing-card";

/** "Sắp tới" and the rest, for the Client and the Agent. */
export function ViewingList({ upcoming, past, side }: { upcoming: ViewingRow[]; past: ViewingRow[]; side: ViewingSide }) {
  return (
    <div className="mt-6 space-y-10">
      <Section title={`Sắp tới (${upcoming.length})`} rows={upcoming} side={side} />
      {past.length > 0 && <Section title="Đã qua hoặc đã huỷ" rows={past} side={side} />}
    </div>
  );
}

function Section({ title, rows, side }: { title: string; rows: ViewingRow[]; side: ViewingSide }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="mt-3 text-ink-muted">Không có lịch hẹn nào sắp tới.</p> : (
        <ul className="mt-3 space-y-4">
          {rows.map((v) => <li key={v.id}><Row v={v} side={side} /></li>)}
        </ul>
      )}
    </section>
  );
}

function Row({ v, side }: { v: ViewingRow; side: ViewingSide }) {
  const published = v.listingStatus === "published";
  const listingHref = side === "agent" ? `/agent/listings/${v.listingId}` : published ? `/nha-cho-thue/${v.listingSlug}` : null;
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line p-4 sm:flex-row">
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-44 sm:self-start">
        {v.cover
          ? <Image src={v.cover} alt="" fill sizes="(min-width: 640px) 176px, 100vw" className="object-cover" />
          : <span className="grid h-full place-items-center text-slate-400"><HomeIcon /></span>}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">
          {listingHref ? <Link href={listingHref} className="hover:underline">{v.listingTitle}</Link> : v.listingTitle}
        </h3>
        <p className="mb-3 text-sm text-ink-muted">
          Phường {v.wardName}{!published && " · tin đã gỡ"}
          {side === "agent" && <> · {v.clientName}</>}
          {side === "agent" && v.contactPhone && (
            <> · <a href={`tel:${v.contactPhone}`} className="font-medium text-ink hover:underline">{v.contactPhone}</a></>
          )}
        </p>
        <ViewingInfo viewing={v} side={side} />
        <Link
          href={`${side === "agent" ? "/agent" : "/account"}/enquiries/${v.enquiryId}`}
          className="mt-3 inline-block text-sm font-semibold text-brand hover:underline"
        >
          {side === "agent" ? "Nhắn tin với người thuê →" : "Nhắn tin với môi giới →"}
        </Link>
      </div>
    </article>
  );
}
