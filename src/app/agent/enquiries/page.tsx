import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { DashboardShell } from "@/components/dashboard-shell";
import { EnquiryStatusBadge } from "@/components/enquiry-status-badge";
import { nextEnquiryAction, type EnquiryStatus } from "@/domain/enquiry";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { ENQUIRY_STATUS_LABEL } from "@/lib/labels";
import { countAgentEnquiries, listAgentEnquiries } from "@/services/enquiry-service";
import { changeEnquiryStatusAction } from "./actions";

export const metadata: Metadata = { title: "Yêu cầu liên hệ", robots: { index: false } };

const STATUSES = Object.keys(ENQUIRY_STATUS_LABEL) as EnquiryStatus[];
const ACTION_LABEL = { mark_contacted: "Đánh dấu đã liên hệ", close: "Đóng yêu cầu" } as const;

type Props = PageProps<"/agent/enquiries">;

export default function AgentEnquiriesPage({ searchParams }: Props) {
  return (
    <DashboardShell title="Yêu cầu liên hệ">
      <Inbox searchParams={searchParams} />
    </DashboardShell>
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
      <div className="mt-4 flex items-center justify-between gap-4">
        <Link href="/agent" className="text-sm text-ink-muted hover:text-ink">← Khu vực môi giới</Link>
      </div>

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
                    <p className="font-medium">{e.clientName}</p>
                    <p className="text-sm text-ink-muted">
                      <a href={`tel:${e.contactPhone}`} className="font-medium text-ink hover:underline">{e.contactPhone}</a>
                      {" · "}{e.clientEmail} · {formatDateTime(e.createdAt)}
                    </p>
                    <p className="mt-1 text-sm">
                      Tin:{" "}
                      <Link href={`/agent/listings/${e.listingId}`} className="text-brand hover:underline">{e.listingTitle}</Link>
                      {e.listingStatus !== "published" && <span className="text-ink-muted"> (không còn đăng)</span>}
                    </p>
                  </div>
                  <EnquiryStatusBadge status={e.status} />
                </div>
                <p className="mt-2 whitespace-pre-line rounded bg-slate-50 p-3 text-sm">{e.message}</p>
                {next && (
                  <div className="mt-3">
                    <ActionButton
                      action={changeEnquiryStatusAction.bind(null, e.id, next)}
                      label={ACTION_LABEL[next]}
                      variant={next === "mark_contacted" ? "primary" : "plain"}
                    />
                  </div>
                )}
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
