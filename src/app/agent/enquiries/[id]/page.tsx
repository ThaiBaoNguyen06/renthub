import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ChatThread } from "@/components/chat-thread";
import { EnquiryStatusBadge } from "@/components/enquiry-status-badge";
import { nextEnquiryAction } from "@/domain/enquiry";
import { requireRole } from "@/lib/auth";
import { formatPriceVnd } from "@/lib/format";
import { ENQUIRY_ACTION_LABEL } from "@/lib/labels";
import { getConversation } from "@/services/enquiry-message-service";
import { enquiryIdSchema } from "@/validators/enquiry";
import { AgentShell } from "../../_components/agent-shell";
import { changeEnquiryStatusAction } from "../actions";

export const metadata: Metadata = { title: "Trò chuyện với người thuê", robots: { index: false } };

export default function AgentConversationPage({ params }: PageProps<"/agent/enquiries/[id]">) {
  return (
    <AgentShell title="Trò chuyện với người thuê" active="enquiries">
      <Conversation params={params} />
    </AgentShell>
  );
}

async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  const agent = await requireRole("agent");
  const id = enquiryIdSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const c = await getConversation(agent, id.data);
  if (!c) notFound(); // missing, or on another agent's listing
  const next = nextEnquiryAction(c.status);

  return (
    <div className="max-w-4xl">
      <Link href="/agent/enquiries" className="text-sm text-ink-muted hover:text-ink">← Tất cả liên hệ</Link>
      <div className="mb-4 mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{c.otherName}</h2>
            <EnquiryStatusBadge status={c.status} />
          </div>
          <p className="text-sm text-ink-muted">
            {c.contactPhone && <><a href={`tel:${c.contactPhone}`} className="font-medium text-ink hover:underline">{c.contactPhone}</a>{" · "}</>}
            <Link href={`/agent/listings/${c.listingId}`} className="text-brand hover:underline">{c.listingTitle}</Link>
            {" · "}{formatPriceVnd(c.monthlyPrice)}/tháng
            {c.listingStatus !== "published" && " (không còn đăng)"}
          </p>
        </div>
        {next && (
          <ActionButton
            key={next}
            action={changeEnquiryStatusAction.bind(null, c.id, next)}
            label={ENQUIRY_ACTION_LABEL[next]}
            confirmText={next === "close" ? "Đóng yêu cầu này? Hai bên sẽ không nhắn thêm được nữa." : undefined}
          />
        )}
      </div>
      {/* The status in the key: closing from this page swaps the reply box for the read-only note at once. */}
      <ChatThread
        key={`${c.id}-${c.status === "closed"}`}
        enquiryId={c.id}
        otherName={c.otherName}
        initialMessages={c.messages}
        initialStatus={c.status}
        truncated={c.truncated}
      />
    </div>
  );
}
