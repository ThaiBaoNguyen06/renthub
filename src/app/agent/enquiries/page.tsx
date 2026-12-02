import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { EnquiryStatusBadge } from "@/components/enquiry-status-badge";
import { UnreadBadge } from "@/components/unread-badge";
import { nextEnquiryAction, type EnquiryStatus } from "@/domain/enquiry";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { ENQUIRY_ACTION_LABEL, ENQUIRY_STATUS_LABEL } from "@/lib/labels";
import { countAgentEnquiries, listAgentEnquiries } from "@/services/enquiry-service";
import { AgentShell } from "../_components/agent-shell";
import { changeEnquiryStatusAction } from "./actions";

export const metadata: Metadata = { title: "Yêu cầu liên hệ", robots: { index: false } };

const STATUSES = Object.keys(ENQUIRY_STATUS_LABEL) as EnquiryStatus[];

type Props = PageProps<"/agent/enquiries">;

export default function AgentEnquiriesPage({ searchParams }: Props) {
  return (
    <AgentShell title="Yêu cầu liên hệ" active="enquiries">
      <Inbox searchParams={searchParams} />
    </AgentShell>
  );
}

// Spec §5: an Agent only sees enquiries on listings they manage (the service joins through
// the assigned Agent of each listing's request). ?trang-thai= filters by status.
async function Inbox({ searchParams }: Pick<Props, "searchParams">) {
  const agent = await requireRole("agent");
  const raw = (await searchParams)["trang-thai"];
  const status = STATUSES.find((s) => s === raw);
  const [rows, counts] = await Promise.all([listAgentEnquiries(agent, status), countAgentEnquiries(agent)]);
  const total = counts.new + counts.contacted + counts.closed;

  return (
    <>
      <nav aria-label="Lọc theo trạng thái" className="mt-4 flex flex-wrap gap-2">
        <Tab href="/agent/enquiries" active={!status} label={`Tất cả (${total})`} />
        {STATUSES.map((s) => (
          <Tab key={s} href={`/agent/enquiries?trang-thai=${s}`} active={status === s} label={`${ENQUIRY_STATUS_LABEL[s]} (${counts[s]})`} />
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="mt-8 text-ink-muted">Không có yêu cầu nào.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded border border-line">
          {rows.map((e) => {
            const next = nextEnquiryAction(e.status);
            return (
              <li key={e.id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <Link href={`/agent/enquiries/${e.id}`} className="font-medium hover:underline">{e.clientName}</Link>
                    <p className="text-sm text-ink-muted">
                      <a href={`tel:${e.contactPhone}`} className="font-medium text-ink hover:underline">{e.contactPhone}</a>
                      {" · "}{e.clientEmail} · {formatDateTime(e.lastAt ?? e.createdAt)}
                    </p>
                    <p className="mt-1 text-sm">
                      Tin:{" "}
                      <Link href={`/agent/listings/${e.listingId}`} className="text-brand hover:underline">{e.listingTitle}</Link>
                      {e.listingStatus !== "published" && <span className="text-ink-muted"> (không còn đăng)</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <UnreadBadge count={e.unread} label="tin chưa đọc" />
                    <EnquiryStatusBadge status={e.status} />
                  </div>
                </div>
                <p className={`mt-2 line-clamp-3 whitespace-pre-line rounded bg-slate-50 p-3 text-sm wrap-anywhere ${e.unread > 0 ? "font-semibold" : ""}`}>
                  {e.lastSenderId && e.lastSenderId !== e.clientId && "Bạn: "}{e.lastBody ?? e.message}
                </p>
                <div className="mt-3 flex flex-wrap items-start gap-3">
                  <Link href={`/agent/enquiries/${e.id}`} className="rounded bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover">
                    {e.status === "closed" ? "Xem lại" : "Trả lời"}
                  </Link>
                  {next && (
                    <ActionButton
                      action={changeEnquiryStatusAction.bind(null, e.id, next)}
                      label={ENQUIRY_ACTION_LABEL[next]}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Tab({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3.5 py-1.5 text-sm ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
    >
      {label}
    </Link>
  );
}
