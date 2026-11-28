import Link from "next/link";
import { ActionButton, type BoundAction } from "@/components/action-button";

type Props = {
  editHref: string | null;
  resubmit: BoundAction | null;
  cancel: BoundAction | null;
};

export function RequestButtons({ editHref, resubmit, cancel }: Props) {
  return (
    <div className="mt-6 flex flex-wrap items-start gap-3">
      {editHref && (
        <Link href={editHref} className="rounded border border-line px-4 py-2 font-medium hover:bg-slate-50">Sửa hồ sơ</Link>
      )}
      {resubmit && <ActionButton action={resubmit} label="Gửi lại cho môi giới" variant="primary" />}
      {cancel && (
        <ActionButton action={cancel} label="Huỷ hồ sơ" variant="danger" confirmText="Bạn chắc chắn muốn huỷ hồ sơ này? Không thể hoàn tác." />
      )}
    </div>
  );
}
