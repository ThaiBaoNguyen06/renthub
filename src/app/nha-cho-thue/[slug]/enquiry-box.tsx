import Link from "next/link";
import { bookViewingAction } from "@/app/viewing-actions";
import { CalendarIcon } from "@/components/icons";
import { ViewingForm } from "@/components/viewing-forms";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime, formatViewingTime } from "@/lib/format";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { getMyEnquiryForListing, getProfilePhone } from "@/services/enquiry-service";
import { viewingDayOptions } from "@/lib/viewing-days";
import { getLiveViewing } from "@/services/viewing-service";
import { sendEnquiryAction } from "./actions";
import { EnquiryForm } from "./enquiry-form";

// Sits inside the price card on the listing page, under the price.
const box = "mt-5 border-t border-line pt-5";
const summary = "flex min-h-12 cursor-pointer list-none items-center justify-center gap-2 rounded-full font-semibold transition-colors [&::-webkit-details-marker]:hidden";

/**
 * The only per-visitor part of the (otherwise prerendered, shared) listing page.
 * It reads the session, so the page renders it inside <Suspense>.
 */
export async function EnquiryBox({ listingId, slug, locale = DEFAULT_LOCALE }: { listingId: string; slug: string; locale?: Locale }) {
  const user = await getCurrentUser();
  if (!user) return <LoginPrompt slug={slug} locale={locale} />;
  const t = getMessages(locale).enquiry;
  const v = getMessages(locale).viewing;
  const lang = locale === "en" ? "en-GB" : "vi-VN";

  if (user.role !== "client") {
    return (
      <div className={box}>
        <p className="font-semibold">{t.contactAgent}</p>
        <p className="mt-1 text-sm text-ink-muted">{t.clientsOnly}</p>
      </div>
    );
  }

  const [existing, phone] = await Promise.all([getMyEnquiryForListing(user, listingId), getProfilePhone(user)]);
  const open = existing?.status === "closed" ? null : existing;
  // Booking and asking lead to the same conversation. Same `name`: opening one form closes the other.
  const booking = (
    <details name="contact">
      <summary className={`${summary} bg-brand text-white hover:bg-brand-hover`}><CalendarIcon className="h-5 w-5" /> {v.book}</summary>
      <ViewingForm
        action={bookViewingAction.bind(null, listingId)}
        days={await viewingDayOptions(lang)}
        phone={open ? undefined : phone}
        withNote
        submitLabel={v.submit}
        locale={locale}
      />
      <p className="mt-3 pb-2 text-xs text-ink-muted">{v.hint}</p>
    </details>
  );

  if (open) {
    const viewing = await getLiveViewing(user, open.id);
    return (
      <div className={box}>
        <div className="mb-5">
          {viewing ? (
            <div className="rounded-xl bg-brand-soft p-4">
              <p className="text-sm text-ink-muted">{v.yours}</p>
              <p className="mt-1 font-semibold">{formatViewingTime(viewing.startsAt, lang)}</p>
              <p className="mt-1 text-sm">{v.statuses[viewing.status as keyof typeof v.statuses]}</p>
              <Link href="/account/viewings" className="mt-2 inline-block text-sm font-semibold text-brand hover:underline">{v.manage}</Link>
            </div>
          ) : booking}
        </div>
        <p className="font-semibold">{t.alreadySent}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {t.sentAt(formatDateTime(open.createdAt))} · {t.status}: <b>{t.statuses[open.status]}</b>
        </p>
        <Link href={`/account/enquiries/${open.id}`} className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">
          {t.openChat}
        </Link>
      </div>
    );
  }

  return (
    <div className={box}>
      <p className="font-semibold">{t.interested}</p>
      <p className="mt-1 text-sm text-ink-muted">{t.interestedText}</p>
      <div className="mt-4 space-y-3">
        {booking}
        <details name="contact">
          <summary className={`${summary} border border-line hover:border-ink`}>{v.ask}</summary>
          <EnquiryForm action={sendEnquiryAction.bind(null, listingId)} defaultPhone={phone} locale={locale} />
        </details>
      </div>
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
