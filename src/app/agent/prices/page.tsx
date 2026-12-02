import type { Metadata } from "next";
import Link from "next/link";
import { ListingStatusBadge } from "@/components/listing-status-badge";
import { canEditListing } from "@/domain/listing";
import { requireRole } from "@/lib/auth";
import { formatPriceVnd } from "@/lib/format";
import { PROPERTY_TYPE_LABEL } from "@/lib/labels";
import { listMyListings } from "@/services/listing-service";
import { PROPERTY_TYPES } from "@/validators/property-request";
import { AgentShell } from "../_components/agent-shell";
import { updatePriceAction } from "../listings/actions";
import { PriceForm } from "./price-form";

export const metadata: Metadata = { title: "Giá thuê", robots: { index: false } };

type Props = PageProps<"/agent/prices">;
type Home = Awaited<ReturnType<typeof listMyListings>>[number];

export default function AgentPricesPage({ searchParams }: Props) {
  return (
    <AgentShell title="Giá thuê" active="prices">
      <Prices searchParams={searchParams} />
    </AgentShell>
  );
}

// Draft and published listings of this Agent. ?loai=<type> narrows the list to edit.
async function Prices({ searchParams }: Pick<Props, "searchParams">) {
  const agent = await requireRole("agent");
  const raw = (await searchParams).loai;
  const homes = (await listMyListings(agent)).filter((l) => canEditListing(l.status)).sort((a, b) => a.monthlyPrice - b.monthlyPrice);
  if (homes.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">Chưa có tin nháp hoặc tin đang đăng để đặt giá.</p>;
  }

  const groups = PROPERTY_TYPES.map((type) => ({ type, homes: homes.filter((h) => h.propertyType === type) })).filter((g) => g.homes.length > 0);
  const open = groups.find((g) => g.type === raw);
  const shown = open?.homes ?? homes;

  return (
    <>
      <h2 className="text-xl font-semibold">Thang giá thuê</h2>
      <PriceScale homes={homes} />

      <h2 className="mt-10 text-xl font-semibold">Giá theo loại nhà</h2>
      <p className="mt-1 text-sm text-ink-muted">Bấm vào một loại để sửa giá từng căn. Khoảng giá tự tính lại sau khi lưu.</p>
      <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto p-1">
        {groups.map((g) => (
          <Link
            key={g.type}
            href={g === open ? "/agent/prices" : `/agent/prices?loai=${g.type}`}
            scroll={false}
            aria-current={g === open ? "true" : undefined}
            className={`min-w-44 flex-1 rounded-2xl border p-4 transition hover:shadow-pill ${g === open ? "border-brand bg-brand-soft" : "border-line"}`}
          >
            <span className="block text-sm text-ink-muted">{PROPERTY_TYPE_LABEL[g.type]} · {g.homes.length} căn</span>
            <span className="block whitespace-nowrap text-lg font-semibold">{priceRange(g.homes)}</span>
            <span className="block text-sm text-ink-muted">{pricePerSqm(g.homes)}</span>
          </Link>
        ))}
      </div>

      <h3 className="mt-8 font-semibold">{open ? PROPERTY_TYPE_LABEL[open.type] : "Tất cả"} ({shown.length} căn, giá từ thấp đến cao)</h3>
      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
        {shown.map((h) => (
          <li key={h.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
            <div className="min-w-0 flex-1 basis-64">
              <Link href={`/agent/requests?ho-so=${h.propertyRequestId}`} className="font-medium hover:underline">{h.title}</Link>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                {PROPERTY_TYPE_LABEL[h.propertyType]} · {h.wardName}{h.areaSqm ? ` · ${h.areaSqm} m²` : ""} <ListingStatusBadge status={h.status} />
              </p>
            </div>
            <PriceForm action={updatePriceAction.bind(null, h.id)} price={h.monthlyPrice} title={h.title} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Homes are sorted by price. "3,8 – 4,5 triệu", or one price. */
function priceRange(homes: Home[]) {
  const low = formatPriceVnd(homes[0].monthlyPrice);
  const high = formatPriceVnd(homes[homes.length - 1].monthlyPrice);
  if (low === high) return low;
  return `${low.endsWith(" triệu") ? low.replace(" triệu", "") : low} – ${high}`;
}

/** Average of each home's price per m²; homes without a size are left out. */
function pricePerSqm(homes: Home[]) {
  const rates = homes.flatMap((h) => (h.areaSqm ? [h.monthlyPrice / h.areaSqm] : []));
  if (rates.length === 0) return "Chưa có diện tích";
  return `${Math.round(rates.reduce((a, b) => a + b, 0) / rates.length).toLocaleString("vi-VN")} ₫/m²`;
}

/** Every home as a dot on one axis from 0 to the highest price. The list below has the same data as text. */
function PriceScale({ homes }: { homes: Home[] }) {
  const max = homes[homes.length - 1].monthlyPrice;
  return (
    <div className="no-scrollbar mt-4 overflow-x-auto rounded-2xl bg-slate-50 px-10 py-4">
      <div className="relative h-36 min-w-xl">
        <div className="absolute inset-x-0 bottom-7 h-0.5 bg-line" />
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <span key={t} className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap text-xs text-ink-muted" style={{ left: `${t * 100}%` }}>
            {t === 0 ? "0" : formatPriceVnd(max * t)}
          </span>
        ))}
        {homes.map((h, i) => (
          <Link
            key={h.id}
            href={`/agent/requests?ho-so=${h.propertyRequestId}`}
            title={h.title}
            aria-label={`${h.title}: ${formatPriceVnd(h.monthlyPrice)}`}
            className="absolute flex -translate-x-1/2 flex-col items-center gap-1"
            style={{ left: `${(h.monthlyPrice / max) * 100}%`, bottom: 22 + (i % 3) * 32 }} // three levels, so close prices stay readable
          >
            <span className="whitespace-nowrap rounded-full border border-line bg-white px-2 text-xs font-semibold">{formatPriceVnd(h.monthlyPrice)}</span>
            <span className="h-3 w-3 rounded-full bg-brand" />
          </Link>
        ))}
      </div>
    </div>
  );
}
