import Link from "next/link";
import { ReportStatusBadge } from "@/components/report-status-badge";
import { formatDateTime } from "@/lib/format";
import { ADMIN_ACTION_LABEL, REPORT_REASON_LABEL } from "@/lib/labels";
import type { listAdminActions } from "@/services/admin-service";
import type { listReports } from "@/services/report-service";

export const inputClass = "min-h-11 w-full rounded border border-line bg-white px-3 py-2 text-sm font-normal";

export type Query = Record<string, string | string[] | undefined>;

/** One value of a search param ("" when missing or repeated). */
export const param = (query: Query, name: string) => {
  const v = query[name];
  return typeof v === "string" ? v.trim() : "";
};

export const pageParam = (query: Query) => {
  const n = Number(param(query, "trang"));
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
};

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1 text-sm font-medium"><span>{label}</span>{children}</label>;
}

export function ReasonField() {
  return (
    <Field label="Lý do (lưu trong lịch sử, chỉ admin thấy)">
      <textarea name="reason" required maxLength={500} rows={2} className={inputClass} />
    </Field>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function Stat({ label, value, href, alert = false }: { label: string; value: number; href?: string; alert?: boolean }) {
  const body = (
    <>
      <span className="block text-sm text-ink-muted">{label}</span>
      <span className={`mt-1 block text-2xl font-bold ${alert && value > 0 ? "text-red-700" : ""}`}>{value}</span>
    </>
  );
  const look = "block rounded-lg border border-line p-4";
  return href ? <Link href={href} className={`${look} transition-colors hover:border-ink`}>{body}</Link> : <div className={look}>{body}</div>;
}

/** Keeps the other filters in the link. */
export function Pager({ path, query, page, hasNext }: { path: string; query: Query; page: number; hasNext: boolean }) {
  if (page === 1 && !hasNext) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (typeof v === "string" && v && k !== "trang") q.set(k, v);
    if (p > 1) q.set("trang", String(p));
    return q.size ? `${path}?${q}` : path;
  };
  const look = "inline-flex min-h-11 items-center rounded border border-line px-4 text-sm font-medium hover:bg-slate-50";
  return (
    <nav aria-label="Phân trang" className="mt-6 flex items-center gap-3">
      {page > 1 && <Link href={href(page - 1)} className={look}>← Trước</Link>}
      <span className="text-sm text-ink-muted">Trang {page}</span>
      {hasNext && <Link href={href(page + 1)} className={look}>Sau →</Link>}
    </nav>
  );
}

export function LockBadge({ isActive }: { isActive: boolean }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${isActive ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
      {isActive ? "Đang hoạt động" : "Đã khóa"}
    </span>
  );
}

export const accountHref = (role: string, id: string) => `/admin/${role === "agent" ? "agents" : "customers"}/${id}`;

export function ReportList({ rows, empty }: { rows: Awaited<ReturnType<typeof listReports>>; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/admin/reports/${r.id}`} className="block p-4 hover:bg-slate-50">
            <span className="flex items-start justify-between gap-4">
              <span className="font-medium">{REPORT_REASON_LABEL[r.reason]}</span>
              <span className="flex shrink-0 gap-2">
                {r.overdue && <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">Chờ lâu</span>}
                <ReportStatusBadge status={r.status} />
              </span>
            </span>
            <span className="mt-1 line-clamp-2 text-sm wrap-anywhere">{r.message}</span>
            <span className="mt-1 block text-sm text-ink-muted">{r.reporterName} · {formatDateTime(r.createdAt)}{r.agentName && ` · Môi giới: ${r.agentName}`}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ActionList({ rows }: { rows: Awaited<ReturnType<typeof listAdminActions>> }) {
  if (rows.length === 0) return <p className="text-sm text-ink-muted">Chưa có thao tác nào.</p>;
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {rows.map((a) => (
        <li key={a.id} className="p-4 text-sm">
          <p>
            <span className="font-medium">{ADMIN_ACTION_LABEL[a.action]}</span>:{" "}
            <Link href={accountHref(a.userRole, a.userId)} className="text-brand underline">{a.userName}</Link>
            {a.toId && <> → <Link href={accountHref("agent", a.toId)} className="text-brand underline">{a.toName}</Link> ({a.itemCount} căn)</>}
            {a.listingTitle && ` · Tin: ${a.listingTitle}`}
          </p>
          {a.reason && <p className="mt-1 whitespace-pre-line wrap-anywhere">Lý do: {a.reason}</p>}
          <p className="mt-1 text-ink-muted">{a.actorName} · {formatDateTime(a.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}
