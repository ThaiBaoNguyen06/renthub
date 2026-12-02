import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { listMyRequests } from "@/services/property-request-service";
import { Empty, HostListingCard, RequestList } from "./_components/host-cards";
import { HostShell } from "./_components/host-shell";

export const metadata: Metadata = { title: "Chủ nhà", robots: { index: false } };

export default function HostPage() {
  return (
    <HostShell title="Tổng quan" active="overview">
      <Overview />
    </HostShell>
  );
}

async function Overview() {
  const host = await requireRole("host");
  const requests = await listMyRequests(host);
  if (requests.length === 0) {
    return <Empty text={`Xin chào ${host.name}. Gửi thông tin nhà, môi giới sẽ xem xét và đăng tin giúp bạn.`} />;
  }

  const todo = requests.filter((r) => r.status === "needs_changes");
  const waiting = requests.filter((r) => r.status === "pending" || r.status === "accepted");
  const live = requests.filter((r) => r.listingStatus === "published");
  const recent = requests.filter((r) => r.status !== "needs_changes").slice(0, 5);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi href="/host/requests?trang-thai=needs_changes" label="Cần bạn chỉnh sửa" value={todo.length} highlight={todo.length > 0} />
        <Kpi href="/host/requests" label="Đang chờ môi giới" value={waiting.length} />
        <Kpi href="/host/listings" label="Tin đang đăng" value={live.length} />
        <Kpi href="/host/listings" label="Lượt liên hệ tin đang đăng" value={live.reduce((n, r) => n + r.enquirers, 0)} />
      </div>

      {todo.length > 0 && <Section title="Cần bạn chỉnh sửa"><RequestList requests={todo} /></Section>}

      <Section title="Tin đang đăng" href="/host/listings">
        {live.length === 0
          ? <Empty text="Chưa có tin nào trên web." />
          : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{live.slice(0, 3).map((r) => <HostListingCard key={r.id} request={r} />)}</div>}
      </Section>

      {recent.length > 0 && <Section title="Hồ sơ gần đây" href="/host/requests"><RequestList requests={recent} /></Section>}
    </>
  );
}

function Section({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold">{title}</h2>
        {href && <Link href={href} className="shrink-0 text-sm font-semibold text-brand hover:underline">Xem tất cả →</Link>}
      </div>
      {children}
    </section>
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
