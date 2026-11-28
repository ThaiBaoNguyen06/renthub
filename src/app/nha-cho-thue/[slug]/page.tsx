import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailGallery } from "@/components/detail-gallery";
import { AreaIcon, BedIcon } from "@/components/icons";
import { ListingCard } from "@/components/listing-card";
import { ListingRow, RowItem } from "@/components/listing-row";
import { SaveButton } from "@/components/save-button";
import { SiteHeader } from "@/components/site-header";
import { formatPriceVnd } from "@/lib/format";
import {
  getMockListing,
  getSimilarListings,
  MOCK_LISTINGS,
  PROPERTY_TYPES,
  WARDS,
  type MockListing,
} from "@/lib/mock-listings";

// shortcut: reads MOCK data. Phase 5 swaps this for published listings from the DB.

type Params = PageProps<"/nha-cho-thue/[slug]">["params"];

/** Prerender every mock listing; other slugs render on request and 404. */
export function generateStaticParams() {
  return MOCK_LISTINGS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const listing = getMockListing((await params).slug);
  if (!listing) return { title: "Không tìm thấy tin" };
  const { ward, type } = labels(listing);
  return {
    title: `${listing.title} – ${type} cho thuê tại ${ward}, Quận 7`,
    description: `${type} ${listing.areaSqm} m², ${listing.bedrooms} phòng ngủ, ${formatPriceVnd(listing.monthlyPrice)}/tháng, đường ${listing.street}, ${ward}.`,
    alternates: { canonical: `/nha-cho-thue/${listing.slug}` },
  };
}

function labels(listing: MockListing) {
  return {
    ward: WARDS.find((w) => w.slug === listing.wardSlug)?.name ?? "",
    type: PROPERTY_TYPES.find((t) => t.value === listing.type)?.label ?? "",
  };
}

export default function ListingPage({ params }: { params: Params }) {
  return (
    <>
      <SiteHeader compact />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10">
        <Suspense fallback={<DetailSkeleton />}>
          <ListingDetail params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function ListingDetail({ params }: { params: Params }) {
  const listing = getMockListing((await params).slug);
  if (!listing) notFound();
  const { ward, type } = labels(listing);
  const similar = getSimilarListings(listing);

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-ink-muted">
        <Link href="/" className="hover:text-ink hover:underline">Trang chủ</Link>
        <span className="mx-2">›</span>
        <Link href={`/thue-nha-quan-7/${listing.wardSlug}`} className="hover:text-ink hover:underline">{ward}</Link>
        <span className="mx-2">›</span>
        <span className="text-ink">{listing.title}</span>
      </nav>

      {/* Photos on one side, information on the other (stacked on phones) */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
        <DetailGallery images={listing.images} alt={`${listing.title} tại ${ward}`} />

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-brand">{type} · {ward}</p>
              <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">{listing.title}</h1>
              <p className="mt-2 text-ink-muted">Đường {listing.street}, phường {ward}, Quận 7 (cũ), TP.HCM</p>
            </div>
            <div className="-mr-2 -mt-2 shrink-0">
              <SaveButton title={listing.title} variant="plain" />
            </div>
          </div>

          <p className="mt-5 text-ink">
            <span className="text-3xl font-bold">{formatPriceVnd(listing.monthlyPrice)}</span>
            <span className="text-ink-muted"> / tháng</span>
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Fact icon={<BedIcon />} label="Phòng ngủ" value={listing.bedrooms} />
            <Fact label="Phòng tắm" value={listing.bathrooms} />
            <Fact icon={<AreaIcon />} label="Diện tích" value={`${listing.areaSqm} m²`} />
            <Fact label="Loại nhà" value={type} />
          </dl>

          <section className="mt-6">
            <h2 className="font-semibold">Tiện ích</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {listing.amenities.map((a) => (
                <li key={a} className="rounded-full border border-line px-3 py-1 text-sm">{a}</li>
              ))}
            </ul>
          </section>

          <section className="mt-6">
            <h2 className="font-semibold">Mô tả</h2>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink-muted">{listing.description}</p>
          </section>

          {/* Enquiries need login (spec §5); the form itself comes in Phase 6. */}
          <div className="mt-8 rounded-2xl border border-line p-5 shadow-pill">
            <p className="font-semibold">Quan tâm căn này?</p>
            <p className="mt-1 text-sm text-ink-muted">Gửi yêu cầu, môi giới RentHub sẽ liên hệ lại để hẹn xem nhà.</p>
            <Link
              href={`/login?callbackUrl=${encodeURIComponent(`/nha-cho-thue/${listing.slug}`)}`}
              className="mt-4 block rounded-full bg-brand py-3 text-center font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              Liên hệ môi giới
            </Link>
          </div>
        </div>
      </div>

      {similar.length > 0 && (
        <div className="mt-12">
          <ListingRow title={`Tin khác tại ${ward}`} href={`/thue-nha-quan-7/${listing.wardSlug}`}>
            {similar.map((l) => (
              <RowItem key={l.slug}>
                <ListingCard listing={l} />
              </RowItem>
            ))}
          </ListingRow>
        </div>
      )}
    </>
  );
}

function Fact({ label, value, icon }: { label: string; value: string | number; icon?: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <dt className="flex items-center gap-1.5 text-xs text-ink-muted">{icon}{label}</dt>
      <dd className="mt-1 font-semibold">{value}</dd>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid animate-pulse gap-8 lg:grid-cols-[7fr_5fr] lg:gap-12">
      <div className="aspect-[4/3] rounded-3xl bg-slate-100" />
      <div className="space-y-4">
        <div className="h-8 w-3/4 rounded bg-slate-100" />
        <div className="h-6 w-1/2 rounded bg-slate-100" />
        <div className="h-24 rounded bg-slate-100" />
      </div>
    </div>
  );
}
