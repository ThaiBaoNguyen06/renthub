import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ListingRow, RowItem } from "@/components/listing-row";
import { requireRole } from "@/lib/auth";
import { countAgentEnquiries } from "@/services/enquiry-service";
import { listAssigned, listQueue, listWards } from "@/services/property-request-service";
import { requestIdSchema } from "@/validators/property-request";
import { AgentShell } from "./_components/agent-shell";
import { Dismissable } from "./_components/dismissable";
import { RequestCard, toCard } from "./_components/request-card";
import { RequestFilter } from "./_components/request-filter";
import { RequestPanel } from "./_components/request-panel";
import { claimRequestAction } from "./requests/actions";

export const metadata: Metadata = { title: "Môi giới", robots: { index: false } };

type Props = PageProps<"/agent">;

export default function AgentPage({ searchParams }: Props) {
  return (
    <AgentShell title="Tổng quan" active="overview">
      <Overview searchParams={searchParams} />
    </AgentShell>
  );
}

// ?ho-so=<id> opens that request under the row; &tu-choi=1 also puts the cursor in the reason box.
async function Overview({ searchParams }: Pick<Props, "searchParams">) {
  const agent = await requireRole("agent");
  const params = await searchParams;
  const open = requestIdSchema.safeParse(params["ho-so"]).data;
  const [queue, mine, enquiries, wards] = await Promise.all([listQueue(agent), listAssigned(agent), countAgentEnquiries(agent), listWards()]);
  const wardName = (id: number) => wards.find((w) => w.id === id)?.name ?? "";
  const live = mine.filter((r) => r.listing?.status === "published").map(toCard);
  const count = (status: string) => mine.filter((r) => r.status === status).length;

  return (
    <>
      <RequestFilter wards={wards} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi href="/agent/requests?trang-thai=pending" label="Host mới gửi" value={queue.length} highlight={queue.length > 0} />
        <Kpi href="/agent/requests?trang-thai=accepted" label="Đang xem xét" value={count("accepted")} />
        <Kpi href="/agent/requests?trang-thai=needs_changes" label="Chờ host chỉnh sửa" value={count("needs_changes")} />
        <Kpi href="/agent/listings" label="Tin đang đăng" value={live.length} />
        <Kpi href="/agent/enquiries?trang-thai=new" label="Liên hệ mới" value={enquiries.new} />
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
                  <ActionButton
                    action={claimRequestAction.bind(null, r.id)}
                    label="Chấp nhận"
                    className="rounded-full bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                  />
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
            <RequestPanel agent={agent} requestId={open} wards={wards} focusReject={params["tu-choi"] === "1"} />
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

function Kpi({ href, label, value, highlight = false }: { href: string; label: string; value: number; highlight?: boolean }) {
  return (
    <Link href={href} className={`rounded-2xl border p-4 transition hover:shadow-pill ${highlight ? "border-brand bg-brand-soft" : "border-line"}`}>
      <span className="block text-sm text-ink-muted">{label}</span>
      <span className="text-3xl font-semibold tabular-nums">{value}</span>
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
