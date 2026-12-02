"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { sendMessageAction } from "@/app/enquiry-message-actions";
import { MESSAGE_MAX_LENGTH, type EnquiryStatus } from "@/domain/enquiry";
import type { ChatMessage } from "@/services/enquiry-message-service";

const POLL_MS = 5_000;
const RETRY_MS = 15_000;

type PollReply = { status: EnquiryStatus; marked: boolean; messages: ChatMessage[] };

function merge(current: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map([...current, ...incoming].map((m) => [m.id, m]));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** Messages + reply box of one enquiry, for both sides. Give it key={enquiryId}. */
export function ChatThread({ enquiryId, otherName, initialMessages, initialStatus, truncated }: {
  enquiryId: string; otherName: string; initialMessages: ChatMessage[]; initialStatus: EnquiryStatus; truncated: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [status, setStatus] = useState(initialStatus);
  const [problem, setProblem] = useState<"offline" | "lost" | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, startSending] = useTransition();

  // Newest id received from the server in order. Our own sent messages do not move it:
  // the other side may have written just before us and that message must still be fetched.
  const cursor = useRef(initialMessages.at(-1)?.id ?? 0);
  const knownStatus = useRef(initialStatus);
  const list = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    let stopped = false;
    const abort = new AbortController();

    async function poll() {
      if (running || stopped || document.hidden) return; // visibilitychange starts it again
      running = true;
      clearTimeout(timer);
      let delay = POLL_MS;
      try {
        const res = await fetch(`/api/enquiries/${enquiryId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ after: cursor.current }),
          signal: abort.signal,
        });
        if (res.status === 401 || res.status === 404) {
          stopped = true;
          setProblem("lost");
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const data: PollReply = await res.json();
        if (stopped) return;
        setProblem(null);
        setStatus(data.status);
        if (data.messages.length > 0) {
          cursor.current = data.messages[data.messages.length - 1].id;
          setMessages((current) => merge(current, data.messages));
          delay = 0; // ask again right away: tells the server these are now read
        } else if (data.status === "closed") {
          stopped = true; // final: nothing new can arrive
        }
        if (data.marked || data.status !== knownStatus.current) {
          knownStatus.current = data.status;
          router.refresh(); // unread numbers and status badge around the conversation
        }
      } catch {
        if (stopped) return;
        setProblem("offline");
        delay = RETRY_MS;
      } finally {
        running = false;
      }
      if (!stopped) timer = setTimeout(poll, delay);
    }

    const onVisible = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", onVisible);
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      abort.abort();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enquiryId, router]);

  // Follow the conversation, unless the reader has scrolled up to older messages.
  useLayoutEffect(() => {
    if (atBottom.current && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);

  function send() {
    const body = text.trim();
    if (!body || sending) return;
    setError("");
    startSending(async () => {
      try {
        const result = await sendMessageAction(enquiryId, body);
        if (!result.ok) return setError(result.error);
        atBottom.current = true;
        setMessages((current) => merge(current, [result.message]));
        setText("");
      } catch {
        setError("Chưa gửi được tin nhắn, vui lòng kiểm tra mạng và thử lại");
      }
    });
  }

  return (
    <section aria-label={`Trò chuyện với ${otherName}`} className="overflow-hidden rounded-2xl border border-line">
      <div
        ref={list}
        role="log"
        aria-label="Tin nhắn"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
        className="h-[55vh] min-h-72 overflow-y-auto bg-slate-50 p-4"
      >
        {truncated && <p className="mb-4 text-center text-xs text-ink-muted">Chỉ hiện các tin nhắn gần nhất</p>}
        <ol className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`flex flex-col ${m.mine ? "items-end" : "items-start"}`}>
              <span className="sr-only">{m.mine ? "Bạn" : otherName}:</span>
              <p className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2 text-[15px] wrap-anywhere sm:max-w-[70%] ${
                m.mine ? "rounded-br-md bg-ink text-white" : "rounded-bl-md border border-line bg-white"
              }`}>
                {m.body}
              </p>
              <span className="mt-1 text-xs text-ink-muted">{m.time}</span>
            </li>
          ))}
        </ol>
      </div>

      {problem && (
        <p role="status" className="border-t border-line bg-amber-50 px-4 py-2 text-sm text-amber-900">
          {problem === "offline"
            ? "Mất kết nối, đang thử lại..."
            : "Không mở được cuộc trò chuyện nữa. Vui lòng tải lại trang hoặc đăng nhập lại."}
        </p>
      )}

      {status === "closed" ? (
        <p className="border-t border-line p-4 text-sm text-ink-muted">Yêu cầu đã đóng, bạn chỉ xem lại được tin nhắn.</p>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-line p-3">
          <div className="flex items-end gap-2">
            <textarea
              aria-label="Nhập tin nhắn"
              placeholder="Nhập tin nhắn..."
              rows={2}
              maxLength={MESSAGE_MAX_LENGTH}
              value={text}
              readOnly={sending}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter breaks the line. isComposing: Enter that only confirms a Vietnamese word.
                if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                send();
              }}
              className="min-w-0 flex-1 resize-none rounded-xl border border-line px-3 py-2 text-base"
            />
            <button
              disabled={sending || !text.trim()}
              className="min-h-11 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              {sending ? "Đang gửi..." : "Gửi"}
            </button>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
        </form>
      )}
    </section>
  );
}
