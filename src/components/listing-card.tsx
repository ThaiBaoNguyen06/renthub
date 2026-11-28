import Link from "next/link";
import { formatPriceVnd } from "@/lib/format";
import { PROPERTY_TYPES, WARDS, type MockListing } from "@/lib/mock-listings";
import { AreaIcon, BedIcon } from "./icons";
import { ListingHoverPreview } from "./listing-hover-preview";
import { PhotoCarousel } from "./photo-carousel";
import { SaveButton } from "./save-button";

const CARD_SIZES = "(min-width: 1280px) 18vw, (min-width: 1024px) 23vw, (min-width: 640px) 45vw, 72vw";

export function ListingCard({ listing, priority = false }: { listing: MockListing; priority?: boolean }) {
  const ward = WARDS.find((w) => w.slug === listing.wardSlug)?.name;
  const type = PROPERTY_TYPES.find((t) => t.value === listing.type)?.label;
  const href = `/nha-cho-thue/${listing.slug}`;
  const alt = `${listing.title} tại ${ward}`;

  return (
    <ListingHoverPreview
      href={href}
      images={listing.images}
      alt={alt}
      heading={`${type} tại ${ward}`}
      info={<PreviewInfo listing={listing} />}
    >
      <article className="relative">
        <Link href={href} tabIndex={-1} aria-hidden className="block">
          {/* Small card: cover photo; on phones you can swipe through the other photos */}
          <PhotoCarousel images={listing.images} alt={alt} sizes={CARD_SIZES} priority={priority} className="aspect-square rounded-2xl" />
        </Link>
        {listing.isNew && (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink shadow-sm">
            Mới đăng
          </span>
        )}

        <Link href={href} className="mt-3 block space-y-0.5 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
          <h3 className="truncate text-[15px] font-semibold text-ink">
            {type} tại {ward}
          </h3>
          <p className="truncate text-sm text-ink-muted">{listing.title}</p>
          <p className="flex items-center gap-3 text-sm text-ink-muted">
            <span className="flex items-center gap-1"><BedIcon /> {listing.bedrooms} PN</span>
            <span className="flex items-center gap-1"><AreaIcon /> {listing.areaSqm} m²</span>
          </p>
          <p className="pt-1 text-[15px] text-ink">
            <span className="font-semibold">{formatPriceVnd(listing.monthlyPrice)}</span> / tháng
          </p>
        </Link>

        <div className="absolute right-1.5 top-1.5">
          <SaveButton title={listing.title} />
        </div>
      </article>
    </ListingHoverPreview>
  );
}

/** Basic info only. The full details are on the listing page. */
function PreviewInfo({ listing }: { listing: MockListing }) {
  return (
    <>
      <p className="text-ink">{listing.title}</p>
      <p className="mt-0.5">
        {listing.bedrooms} phòng ngủ · {listing.bathrooms} phòng tắm · {listing.areaSqm} m² · Đường {listing.street}
      </p>
      <p className="mt-2 flex items-center justify-between">
        <span className="text-ink"><span className="text-base font-semibold">{formatPriceVnd(listing.monthlyPrice)}</span> / tháng</span>
        <span className="font-medium text-brand">Xem chi tiết →</span>
      </p>
    </>
  );
}
