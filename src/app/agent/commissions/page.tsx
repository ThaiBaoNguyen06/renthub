import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ListingStatusBadge } from "@/components/listing-status-badge";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { commissionTotals } from "@/domain/commission";
import { requireRole } from "@/lib/auth";
import { formatDate, formatPriceVnd } from "@/lib/format";
import { listCommissions } from "@/services/commission-service";
import { AgentShell } from "../_components/agent-shell";
import { saveCommissionAction, setCommissionReceivedAction } from "./actions";
import { CommissionForm } from "./commission-form";

export const metadata: Metadata = { title: "Hoa hồng", robots: { index: false } };

const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;

export default function AgentCommissionsPage() {
  return (
    <AgentShell title="Hoa hồng" active="commissions">
      <Commissions />
    </AgentShell>
  );
}

type Row = Awaited<ReturnType<typeof listCommissions>>[number];

async function Commissions() {
  const agent = await requireRole("agent");
  const rows = await listCommissions(agent);
  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">Chưa có hồ sơ nào. Hoa hồng được điền khi bạn chấp nhận hồ sơ.</p>;
  }
  const totals = commissionTotals(rows);
  const expected = rows.filter((r) => !r.receivedAt);
  const received = rows.filter((r) => r.receivedAt);
  const empty = expected.filter((r) => r.amount == null).length;

  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Total label="Dự kiến" value={totals.expected} note={empty > 0 ? `${empty} hồ sơ chưa điền` : undefined} highlight />
        <Total label="Đã nhận tháng này" value={totals.receivedThisMonth} />
        <Total label="Đã nhận tổng cộng" value={totals.received} />
      </dl>

      <h2 className="mt-10 text-xl font-semibold">Dự kiến ({expected.length})</h2>
      <p className="mt-1 text-sm text-ink-muted">Chỉ bạn thấy số tiền này. Đánh dấu đã nhận được khi hồ sơ đã duyệt và có số tiền.</p>
      {expected.length > 0 && (
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
          {expected.map((r) => (
            <Item key={r.id} row={r}>
              <CommissionForm action={saveCommissionAction.bind(null, r.id)} amount={r.amount} title={r.title} />
              {r.status === "approved" && r.amount != null && (
                <ActionButton
                  action={setCommissionReceivedAction.bind(null, r.id, true)}
                  label="Đã nhận"
                  confirmText={`Đã nhận ${vnd(r.amount)} hoa hồng của “${r.title}”?`}
                  className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                />
              )}
            </Item>
          ))}
        </ul>
      )}

      {received.length > 0 && (
        <>
          <h2 className="mt-10 text-xl font-semibold">Đã nhận ({received.length})</h2>
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
            {received.map((r) => (
              <Item key={r.id} row={r}>
                <p className="text-right">
                  <span className="block font-semibold tabular-nums">{vnd(r.amount ?? 0)}</span>
                  <span className="text-sm text-ink-muted">Nhận ngày {formatDate(r.receivedAt!)}</span>
                </p>
                <ActionButton
                  action={setCommissionReceivedAction.bind(null, r.id, false)}
                  label="Hoàn tác"
                  confirmText="Chuyển khoản này về lại dự kiến?"
                  className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-ink disabled:opacity-50"
                />
              </Item>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Item({ row: r, children }: { row: Row; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
      <div className="min-w-0 flex-1 basis-64">
        <Link href={`/agent/requests?ho-so=${r.id}`} className="font-medium hover:underline">{r.title}</Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          {r.wardName} · {formatPriceVnd(r.monthlyPrice)}/tháng
          {r.listingStatus ? <ListingStatusBadge status={r.listingStatus} /> : <RequestStatusBadge status={r.status} />}
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </li>
  );
}

function Total({ label, value, note, highlight = false }: { label: string; value: number; note?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${highlight ? "border-brand bg-brand-soft" : "border-line"}`}>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{vnd(value)}</dd>
      {note && <dd className="text-sm text-ink-muted">{note}</dd>}
    </div>
  );
}
