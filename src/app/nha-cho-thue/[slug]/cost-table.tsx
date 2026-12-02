import type { PublicListingDetail } from "@/db/queries/public-listings";
import { formatVnd, getMessages, type Locale } from "@/lib/i18n/messages";

type Listing = Pick<PublicListingDetail,
  "monthlyPrice" | "depositMonths" | "managementFee" | "electricityPrice" | "waterPrice" | "waterUnit">;

/** What the home costs each month and to move in (spec §4). Only known amounts are added up. */
export function CostTable({ listing, locale }: { listing: Listing; locale: Locale }) {
  const t = getMessages(locale).detail.costs;
  const { monthlyPrice: rent, depositMonths, managementFee } = listing;
  const vnd = (n: number) => formatVnd(n, locale);
  const cost = (n: number | null, unit = "") => (n == null ? t.unknown : n === 0 ? t.free : `${vnd(n)} ${unit}`.trim());

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Group title={t.monthly} total={managementFee != null ? { label: t.fixedTotal, value: vnd(rent + managementFee) } : null}>
        <Row label={t.rent} value={vnd(rent)} />
        <Row label={t.managementFee} value={cost(managementFee)} />
        <Row label={t.electricity} value={cost(listing.electricityPrice, t.perKwh)} />
        <Row label={t.water} value={cost(listing.waterPrice, t.perWaterUnit[listing.waterUnit])} />
      </Group>
      <Group title={t.moveIn} total={depositMonths != null ? { label: t.moveInTotal, value: vnd(rent * (depositMonths + 1)) } : null}>
        <Row label={t.deposit(depositMonths)} value={depositMonths == null ? t.unknown : depositMonths === 0 ? t.noDeposit : vnd(rent * depositMonths)} />
        <Row label={t.firstMonth} value={vnd(rent)} />
      </Group>
    </div>
  );
}

function Group({ title, total, children }: {
  title: string; total: { label: string; value: string } | null; children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-line p-4">
      <h3 className="font-semibold">{title}</h3>
      <dl className="mt-3 flex flex-1 flex-col gap-2.5 text-[15px]">
        {children}
        {total && (
          <div className="mt-auto flex flex-wrap justify-between gap-x-4 border-t border-line pt-3 font-semibold">
            <dt>{total.label}</dt>
            <dd className="tabular-nums">{total.value}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
