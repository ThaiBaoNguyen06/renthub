import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { ENQUIRY_STATUS_LABEL } from "@/lib/labels";
import { getMyEnquiryForListing, getProfilePhone } from "@/services/enquiry-service";
import { sendEnquiryAction } from "./actions";
import { EnquiryForm } from "./enquiry-form";

const box = "mt-8 rounded-2xl border border-line p-5 shadow-pill";

/**
 * The only per-visitor part of the (otherwise prerendered, shared) listing page.
 * It reads the session, so the page renders it inside <Suspense>.
 */
export async function EnquiryBox({ listingId, slug }: { listingId: string; slug: string }) {
  const user = await getCurrentUser();
  if (!user) return <LoginPrompt slug={slug} />;

  if (user.role !== "client") {
    return (
      <div className={box}>
        <p className="font-semibold">Liên hệ môi giới</p>
        <p className="mt-1 text-sm text-ink-muted">Chỉ tài khoản người thuê mới gửi được yêu cầu liên hệ.</p>
      </div>
    );
  }

  const [existing, phone] = await Promise.all([getMyEnquiryForListing(user, listingId), getProfilePhone(user)]);
  if (existing && existing.status !== "closed") {
    return (
      <div className={box}>
        <p className="font-semibold">Bạn đã gửi yêu cầu cho tin này</p>
        <p className="mt-1 text-sm text-ink-muted">
          Gửi lúc {formatDateTime(existing.createdAt)} · Trạng thái: <b>{ENQUIRY_STATUS_LABEL[existing.status]}</b>
        </p>
        <Link href="/account/enquiries" className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">
          Xem các yêu cầu của tôi →
        </Link>
      </div>
    );
  }

  return (
    <div className={box}>
      <p className="font-semibold">Quan tâm căn này?</p>
      <p className="mt-1 text-sm text-ink-muted">Gửi yêu cầu, môi giới RentHub sẽ liên hệ lại để hẹn xem nhà.</p>
      <EnquiryForm action={sendEnquiryAction.bind(null, listingId)} defaultPhone={phone} />
    </div>
  );
}

/** Also the Suspense fallback: what guests see, and what everyone sees for a split second. */
export function LoginPrompt({ slug }: { slug: string }) {
  return (
    <div className={box}>
      <p className="font-semibold">Quan tâm căn này?</p>
      <p className="mt-1 text-sm text-ink-muted">Đăng nhập để gửi yêu cầu, môi giới RentHub sẽ liên hệ lại để hẹn xem nhà.</p>
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(`/nha-cho-thue/${slug}`)}`}
        className="mt-4 block rounded-full bg-brand py-3 text-center font-semibold text-white transition-colors hover:bg-brand-hover"
      >
        Đăng nhập để liên hệ
      </Link>
    </div>
  );
}
