import type { Metadata } from "next";
import { ListingRow, RowItem } from "@/components/listing-row";
import { requireRole } from "@/lib/auth";
import { listAssigned, listQueue, listWards } from "@/services/property-request-service";
import { requestIdSchema } from "@/validators/property-request";
import { AgentShell } from "../_components/agent-shell";
import { RequestCard, toCard } from "../_components/request-card";
import { filterQuery, parseFilter, RequestFilter } from "../_components/request-filter";
import { RequestPanel } from "../_components/request-panel";

export const metadata: Metadata = { title: "Hồ sơ", robots: { index: false } };

type Props = PageProps<"/agent/requests">;

export default function AgentRequestsPage({ searchParams }: Props) {
  return (
    <AgentShell title="Hồ sơ" active="requests">
      <Requests searchParams={searchParams} />
    </AgentShell>
  );
}

// Waiting requests + this Agent's own, one row per ward. ?ho-so=<id> picks the one shown on top.
async function Requests({ searchParams }: Pick<Props, "searchParams">) {
  const agent = await requireRole("agent");
  const params = await searchParams;
  const filter = parseFilter(params);
  const [mine, queue, wards] = await Promise.all([listAssigned(agent), listQueue(agent), listWards()]);

  const closed = (status: string) => status === "rejected" || status === "cancelled";
  const cards = [...mine, ...queue].map(toCard)
    .filter((c) => (!filter.wardId || c.wardId === filter.wardId)
      && (!filter.status || c.status === filter.status)
      && c.title.toLowerCase().includes(filter.q.toLowerCase()))
    .sort((a, b) => Number(closed(a.status)) - Number(closed(b.status))); // finished ones last
  const selected = requestIdSchema.safeParse(params["ho-so"]).data ?? cards[0]?.id;

  const hrefFor = (id: string) => {
    const query = filterQuery(filter);
    query.set("ho-so", id);
    return `/agent/requests?${query}`;
  };

  return (
    <>
      <RequestFilter key={filterQuery(filter).toString()} wards={wards} current={filter} />
      {selected && <RequestPanel key={selected} agent={agent} requestId={selected} wards={wards} />}
      {cards.length === 0 && <p className="mt-6 rounded-2xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">Không có hồ sơ nào khớp.</p>}
      <div className="mt-4">
        {wards.map((w) => {
          const inWard = cards.filter((c) => c.wardId === w.id);
          return inWard.length > 0 && (
            <ListingRow key={w.id} title={`Hồ sơ tại ${w.name} (${inWard.length})`}>
              {inWard.map((c) => (
                <RowItem key={c.id}>
                  <RequestCard card={c} wardName={w.name} href={hrefFor(c.id)} selected={c.id === selected} />
                </RowItem>
              ))}
            </ListingRow>
          );
        })}
      </div>
    </>
  );
}
