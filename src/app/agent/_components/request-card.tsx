import Image from "next/image";
import Link from "next/link";
import { AreaIcon, BedIcon, BuildingIcon, DoorIcon, HomeIcon, SofaIcon, StoreIcon, TreeIcon } from "@/components/icons";
import type { ListingStatus } from "@/domain/listing";
import type { RequestStatus } from "@/domain/property-request";
import { formatPriceVnd } from "@/lib/format";
import { listingImageUrl } from "@/lib/image-url";
import { LISTING_STATUS_LABEL, PROPERTY_TYPE_LABEL, REQUEST_STATUS_LABEL } from "@/lib/labels";
import type { listAssigned, listQueue } from "@/services/property-request-service";

type PropertyType = keyof typeof PROPERTY_TYPE_LABEL;

const TYPE_ICON = { apartment: BuildingIcon, house: HomeIcon, townhouse: StoreIcon, villa: TreeIcon, studio: SofaIcon, room: DoorIcon };

export type CardData = {
  id: string; status: RequestStatus; listingStatus: ListingStatus | null; coverPath: string | null;
  title: string; type: PropertyType; wardId: number; price: number; areaSqm: number | null; bedrooms: number | null;
};

type QueueRow = Awaited<ReturnType<typeof listQueue>>[number];
type AssignedRow = Awaited<ReturnType<typeof listAssigned>>[number];

/** One card per request. Once it has a listing, the listing's content is the current one. */
export function toCard(r: QueueRow | AssignedRow): CardData {
  const listing = "listing" in r ? r.listing : null;
  const current = listing ?? r;
  return {
    id: r.id,
    status: r.status,
    listingStatus: listing?.status ?? null,
    coverPath: "coverPath" in r ? r.coverPath : null,
    title: current.title,
    type: current.propertyType,
    wardId: current.wardId,
    price: current.monthlyPrice,
    areaSqm: current.areaSqm,
    bedrooms: current.bedrooms,
  };
}

/** Photo, or the property type's icon: Hosts do not send photos, those come with the listing. */
export function Cover({ path, type, sizes }: { path: string | null; type: PropertyType; sizes: string }) {
  const Icon = TYPE_ICON[type];
  return path
    ? <Image src={listingImageUrl(path)} alt="" fill sizes={sizes} className="object-cover" />
    : <span className="absolute inset-0 grid place-items-center bg-brand-soft text-brand/50"><Icon className="h-1/3 w-1/3" /></span>;
}

export function RequestCard({ card, wardName, href, selected, scroll }: {
  card: CardData; wardName: string; href: string; selected: boolean; scroll?: boolean;
}) {
  return (
    <Link href={href} scroll={scroll} aria-current={selected ? "true" : undefined} className="group block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
      <span className={`relative block aspect-square overflow-hidden rounded-2xl border-[3px] ${selected ? "border-brand" : "border-transparent"}`}>
        <Cover path={card.coverPath} type={card.type} sizes="(min-width: 1280px) 18vw, (min-width: 1024px) 23vw, (min-width: 640px) 45vw, 72vw" />
        <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink shadow-sm">
          {card.listingStatus ? LISTING_STATUS_LABEL[card.listingStatus] : REQUEST_STATUS_LABEL[card.status]}
        </span>
      </span>
      <span className="mt-3 block truncate text-[15px] font-semibold">{PROPERTY_TYPE_LABEL[card.type]} tại {wardName}</span>
      <span className="block truncate text-sm text-ink-muted group-hover:underline">{card.title}</span>
      <span className="flex min-h-5 items-center gap-3 text-sm text-ink-muted">
        {card.bedrooms != null && <span className="flex items-center gap-1"><BedIcon /> {card.bedrooms} PN</span>}
        {card.areaSqm != null && <span className="flex items-center gap-1"><AreaIcon /> {card.areaSqm} m²</span>}
      </span>
      <span className="block pt-1 text-[15px]"><span className="font-semibold">{formatPriceVnd(card.price)}</span> / tháng</span>
    </Link>
  );
}
