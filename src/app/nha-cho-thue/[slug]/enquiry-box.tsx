import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { getMyEnquiryForListing, getProfilePhone } from "@/services/enquiry-service";
import { sendEnquiryAction } from "./actions";
import { EnquiryForm } from "./enquiry-form";

// Sits inside the price card on the listing page, under the price.
const box = "mt-5 border-t border-line pt-5";

/**
 * The only per-visitor part of the (otherwise prerendered, shared) listing page.
 * It reads the session, so the page renders it inside <Suspense>.
 */
export async function EnquiryBox({ listingId, slug, locale = DEFAULT_LOCALE }: { listingId: string; slug: string; locale?: Locale }) {
  const user = await getCurrentUser();
  if (!user) return <LoginPrompt slug={slug} locale={locale} />;
  const t = getMessages(locale).enquiry;

  if (user.role !== "client") {
    return (
      <div className={box}>
        <p className="font-semibold">{t.contactAgent}</p>
        <p className="mt-1 text-sm text-ink-muted">{t.clientsOnly}</p>
      </div>
    );
  }

  const [existing, phone] = await Promise.all([getMyEnquiryForListing(user, listingId), getProfilePhone(user)]);
  if (existing && existing.status !== "closed") {
    return (
      <div className={box}>
        <p className="font-semibold">{t.alreadySent}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {t.sentAt(formatDateTime(existing.createdAt))} · {t.status}: <b>{t.statuses[existing.status]}</b>
        </p>
        <Link href={`/account/enquiries/${existing.id}`} className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">
          {t.openChat}
        </Link>
      </div>
    );
  }

  return (
    <div className={box}>
      <p className="font-semibold">{t.interested}</p>
      <p className="mt-1 text-sm text-ink-muted">{t.interestedText}</p>
      <EnquiryForm action={sendEnquiryAction.bind(null, listingId)} defaultPhone={phone} locale={locale} />
    </div>
  );
}

/** Also the Suspense fallback: what guests see, and what everyone sees for a split second. */
export function LoginPrompt({ slug, locale = DEFAULT_LOCALE }: { slug: string; locale?: Locale }) {
  const t = getMessages(locale).enquiry;
  return (
    <div className={box}>
      <p className="font-semibold">{t.interested}</p>
      <p className="mt-1 text-sm text-ink-muted">{t.loginText}</p>
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(`/nha-cho-thue/${slug}`)}`}
        className="mt-4 block rounded-full bg-brand py-3 text-center font-semibold text-white transition-colors hover:bg-brand-hover"
      >
        {t.loginCta}
      </Link>
    </div>
  );
}
