import { connection } from "next/server";
import { changeViewingAction, proposeViewingAction } from "@/app/viewing-actions";
import { isLive, viewingActions, type ViewingSide, type ViewingStatus } from "@/domain/viewing";
import { formatViewingTime } from "@/lib/format";
import { VIEWING_STATUS_LABEL, VIEWING_STATUS_STYLE } from "@/lib/labels";
import { viewingDayOptions } from "@/lib/viewing-days";
import { ActionButton } from "./action-button";
import { CalendarIcon } from "./icons";
import { ViewingForm, ViewingReasonForm } from "./viewing-forms";

type Viewing = { id: string; startsAt: Date; status: ViewingStatus; reason: string | null };

const primary = "min-h-11 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-hover disabled:opacity-60";
const plain = "min-h-11 rounded-full border border-line bg-white px-5 font-medium hover:border-ink disabled:opacity-60";
const summary = `${plain} inline-flex cursor-pointer list-none items-center group-open:border-ink [&::-webkit-details-marker]:hidden`;

function ViewingStatusBadge({ viewing, side, now }: { viewing: Viewing; side: ViewingSide; now: Date }) {
  // Once the time has passed nobody can act on it: "confirmed" means done, the others were never settled.
  const over = !isLive(viewing, now);
  const label = over && viewing.status === "confirmed" ? "Đã qua"
    : over && (viewing.status === "pending" || viewing.status === "proposed") ? "Quá giờ, chưa xác nhận"
    : null;
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${VIEWING_STATUS_STYLE[label ? "cancelled" : viewing.status]}`}>
      {label ?? VIEWING_STATUS_LABEL[side][viewing.status]}
    </span>
  );
}

/** Time, status and the buttons this side may use now. Request-time: render it inside <Suspense>. */
export async function ViewingInfo({ viewing, side }: { viewing: Viewing; side: ViewingSide }) {
  await connection(); // reads the current time
  const now = new Date();
  const can = viewingActions(viewing, side, now);
  const act = (action: "confirm" | "accept" | "decline" | "cancel") => changeViewingAction.bind(null, viewing.id, action);
  const days = can.includes("propose") ? await viewingDayOptions() : [];
  const refuse = can.includes("decline") ? "decline" : "cancel";

  return (
    // The key closes open forms once the viewing has changed.
    <div key={`${viewing.status}-${viewing.startsAt.getTime()}`}>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 font-semibold">
          <CalendarIcon className="h-5 w-5 text-brand" />{formatViewingTime(viewing.startsAt)}
        </span>
        <ViewingStatusBadge viewing={viewing} side={side} now={now} />
      </p>
      {viewing.reason && <p className="mt-1 text-sm text-ink-muted wrap-anywhere">Lý do: {viewing.reason}</p>}

      {can.length > 0 && (
        <div className="mt-3 flex flex-wrap items-start gap-2">
          {can.includes("confirm") && <ActionButton action={act("confirm")} label="Xác nhận" className={primary} />}
          {can.includes("accept") && <ActionButton action={act("accept")} label="Đồng ý giờ này" className={primary} />}
          {can.includes("propose") && (
            <details name={`viewing-${viewing.id}`} className="group open:w-full">
              <summary className={summary}>{viewing.status === "confirmed" ? "Đổi giờ" : "Đề nghị giờ khác"}</summary>
              <div className="max-w-md pb-2">
                <ViewingForm action={proposeViewingAction.bind(null, viewing.id)} days={days} submitLabel="Gửi giờ mới cho người thuê" />
              </div>
            </details>
          )}
          {side === "agent" && can.includes(refuse) && (
            <details name={`viewing-${viewing.id}`} className="group open:w-full">
              <summary className={summary}>{refuse === "decline" ? "Từ chối" : "Huỷ lịch"}</summary>
              <div className="max-w-md pb-2">
                <ViewingReasonForm action={act(refuse)} submitLabel={refuse === "decline" ? "Từ chối lịch này" : "Huỷ lịch này"} />
              </div>
            </details>
          )}
          {side === "client" && can.includes("cancel") && (
            <ActionButton action={act("cancel")} label="Huỷ lịch" className={plain} confirmText="Huỷ lịch xem nhà này?" />
          )}
        </div>
      )}
    </div>
  );
}
