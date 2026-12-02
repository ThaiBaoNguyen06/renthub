import type { Metadata } from "next";
import Link from "next/link";
import { ListingRow, RowItem } from "@/components/listing-row";
import { commissionTotals } from "@/domain/commission";
import { requireRole } from "@/lib/auth";
import { formatPriceVnd } from "@/lib/format";
import { listCommissions } from "@/services/commission-service";
import { countAgentEnquiries } from "@/services/enquiry-service";
import { listAssigned, listQueue, listWards } from "@/services/property-request-service";
import { requestIdSchema } from "@/validators/property-request";
import { AgentShell } from "./_components/agent-shell";
import { Dismissable } from "./_components/dismissable";
import { RequestCard, toCard } from "./_components/request-card";
import { RequestFilter } from "./_components/request-filter";
import { RequestPanel } from "./_components/request-panel";

export const metadata: Metadata = { title: "Môi giới", robots: { index: false } };

type Props = PageProps<"/agent">;

export default function AgentPage({ searchParams }: Props) {
  return (
    <AgentShell title="Tổng quan" active="overview">
      <Overview searchParams={searchParams} />
    </AgentShell>
  );
}

// ?ho-so=<id> opens that request under the row; &tu-choi=1 also puts the cursor in the reason box, &nhan=1 in the commission box.
async function Overview({ searchParams }: Pick<Props, "searchParams">) {
  const agent = await requireRole("agent");
  const params = await searchParams;
  const open = requestIdSchema.safeParse(params["ho-so"]).data;
  const [queue, mine, enquiries, wards, commissions] = await Promise.all([
    listQueue(agent), listAssigned(agent), countAgentEnquiries(agent), listWards(), listCommissions(agent),
  ]);
  const wardName = (id: number) => wards.find((w) => w.id === id)?.name ?? "";
  const live = mine.filter((r) => r.listing?.status === "published").map(toCard);
  const count = (status: string) => mine.filter((r) => r.status === status).length;

  return (
    <>
      <RequestFilter wards={wards} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Kpi href="/agent/requests?trang-thai=pending" label="Host mới gửi" value={queue.length} highlight={queue.length > 0} />
        <Kpi href="/agent/requests?trang-thai=accepted" label="Đang xem xét" value={count("accepted")} />
        <Kpi href="/agent/requests?trang-thai=needs_changes" label="Chờ host chỉnh sửa" value={count("needs_changes")} />
        <Kpi href="/agent/listings" label="Tin đang đăng" value={live.length} />
        <Kpi href="/agent/enquiries?trang-thai=new" label="Liên hệ mới" value={enquiries.new} />
        <Kpi href="/agent/commissions" label="Hoa hồng dự kiến" value={formatPriceVnd(commissionTotals(commissions).expected)} />
      </div>

      <div className="mt-6">
        {queue.length === 0 ? (
          <EmptySection title="Hồ sơ host gửi lên" text="Không có hồ sơ nào đang chờ bạn trả lời." />
        ) : (
          <ListingRow title={`Hồ sơ host gửi lên (${queue.length})`}>
            {queue.map((r) => (
              <RowItem key={r.id}>
                <RequestCard
                  card={toCard(r)}
                  wardName={wardName(r.wardId)}
                  href={open === r.id ? "/agent" : `/agent?ho-so=${r.id}`}
                  selected={open === r.id}
                  scroll={false}
                />
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <Link href={`/agent?ho-so=${r.id}&nhan=1`} scroll={false} className="rounded-full bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover">
                    Chấp nhận
                  </Link>
                  <Link href={`/agent?ho-so=${r.id}&tu-choi=1`} scroll={false} className="rounded-full border border-line px-4 py-2 font-semibold text-red-700 hover:border-red-200 hover:bg-red-50">
                    Không chấp nhận
                  </Link>
                </div>
              </RowItem>
            ))}
          </ListingRow>
        )}
        {open && (
          <Dismissable key={open} closeHref="/agent">
            <RequestPanel agent={agent} requestId={open} wards={wards} focusReject={params["tu-choi"] === "1"} focusClaim={params.nhan === "1"} />
          </Dismissable>
        )}
      </div>

      {live.length === 0 ? (
        <EmptySection title="Quản lý tin đang đăng" text="Bạn chưa có tin nào đang đăng." />
      ) : (
        <ListingRow title={`Quản lý tin đang đăng (${live.length})`} href="/agent/listings">
          {live.map((card) => (
            <RowItem key={card.id}>
              <RequestCard card={card} wardName={wardName(card.wardId)} href={`/agent/requests?ho-so=${card.id}`} selected={false} />
            </RowItem>
          ))}
        </ListingRow>
      )}
    </>
  );
}

function Kpi({ href, label, value, highlight = false }: { href: string; label: string; value: number | string; highlight?: boolean }) {
  return (
    <Link href={href} className={`rounded-2xl border p-4 transition hover:shadow-pill ${highlight ? "border-brand bg-brand-soft" : "border-line"}`}>
      <span className="block text-sm text-ink-muted">{label}</span>
      <span className={`block whitespace-nowrap font-semibold leading-9 tabular-nums ${typeof value === "string" ? "text-xl" : "text-3xl"}`}>{value}</span>
    </Link>
  );
}

function EmptySection({ title, text }: { title: string; text: string }) {
  return (
    <section className="py-6">
      <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
      <p className="mt-4 rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">{text}</p>
    </section>
  );
}
