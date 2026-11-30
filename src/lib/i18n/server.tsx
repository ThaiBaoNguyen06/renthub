import "server-only";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "./messages";

/** The visitor's language from the cookie. Request-time: call it only inside <Suspense>. */
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/**
 * Renders `children(locale)` for the visitor's language. The prerendered shell (and crawlers)
 * get the Vietnamese version as the fallback; the real locale streams in at request time.
 */
export function WithLocale({ children }: { children: (locale: Locale) => ReactNode }) {
  return (
    <Suspense fallback={children(DEFAULT_LOCALE)}>
      <Resolve>{children}</Resolve>
    </Suspense>
  );
}

async function Resolve({ children }: { children: (locale: Locale) => ReactNode }) {
  return children(await getLocale());
}
