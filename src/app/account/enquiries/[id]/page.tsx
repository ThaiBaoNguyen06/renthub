import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bookViewingAction } from "@/app/viewing-actions";
import { Avatar } from "@/components/avatar";
import { ChatThread } from "@/components/chat-thread";
import { DashboardShell } from "@/components/dashboard-shell";
import { EnquiryStatusBadge } from "@/components/enquiry-status-badge";
import { CalendarIcon } from "@/components/icons";
import { ViewingInfo } from "@/components/viewing-card";
import { ViewingForm } from "@/components/viewing-forms";
import { requireRole } from "@/lib/auth";
import { formatPriceVnd } from "@/lib/format";
import { viewingDayOptions } from "@/lib/viewing-days";
import { getConversation } from "@/services/enquiry-message-service";
import { getLiveViewing } from "@/services/viewing-service";
import { enquiryIdSchema } from "@/validators/enquiry";

export const metadata: Metadata = { title: "Trò chuyện với môi giới", robots: { index: false } };

export default function ClientConversationPage({ params }: PageProps<"/account/enquiries/[id]">) {
  return (
    <DashboardShell title="Trò chuyện với môi giới">
      <Conversation params={params} />
    </DashboardShell>
  );
}

async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  const client = await requireRole("client");
  const id = enquiryIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const c = await getConversation(client, id.data);
  if (!c) notFound(); // missing or another client's
  const viewing = await getLiveViewing(client, c.id);

  return (
    <div className="mt-4">
      <Link href="/account/enquiries" className="text-sm text-ink-muted hover:text-ink">← Tất cả tin nhắn</Link>
      <div className="mb-4 mt-3 flex items-start justify-between gap-4">
        <Avatar name={c.otherName} path={c.otherAvatar} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{c.otherName}</h2>
          <p className="text-sm text-ink-muted">
            {c.listingStatus === "published" ? (
              <Link href={`/nha-cho-thue/${c.listingSlug}`} className="text-brand hover:underline">{c.listingTitle}</Link>
            ) : (
              <>{c.listingTitle} (tin đã gỡ)</>
            )}
            {" · "}{formatPriceVnd(c.monthlyPrice)}/tháng
          </p>
        </div>
        <EnquiryStatusBadge status={c.status} />
      </div>
      {viewing ? (
        <section aria-label="Lịch xem nhà" className="mb-4 rounded-2xl border border-line p-4">
          <ViewingInfo viewing={viewing} side="client" />
        </section>
      ) : c.status !== "closed" && c.listingStatus === "published" && (
        <details className="mb-4 rounded-2xl border border-line p-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-brand [&::-webkit-details-marker]:hidden">
            <CalendarIcon className="h-5 w-5" /> Đặt lịch xem nhà
          </summary>
          <div className="max-w-md">
            <ViewingForm action={bookViewingAction.bind(null, c.listingId)} days={await viewingDayOptions()} withNote submitLabel="Gửi lịch hẹn" />
          </div>
        </details>
      )}
      <ChatThread
        key={c.id}
        enquiryId={c.id}
        otherName={c.otherName}
        initialMessages={c.messages}
        initialStatus={c.status}
        truncated={c.truncated}
      />
    </div>
  );
}
