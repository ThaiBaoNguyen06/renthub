import { getWards } from "@/db/queries/public-listings";
import { PRICE_RANGES, PROPERTY_TYPES, type SearchFilters } from "@/lib/search-params";
import { DEFAULT_LOCALE, getMessages, type Locale } from "@/lib/i18n/messages";
import { SearchIcon } from "./icons";
import { SearchTools } from "./search-tools";

// Plain GET form: works without JavaScript and produces a shareable URL.
// /thue-nha-quan-7 reads ?phuong=&loai=&gia=… (see src/lib/search-params.ts).
// The filter and sort menus below the bar are part of the same form.
// Wards come from a cached query, so this stays cheap on every page.
export async function SearchBar({ current, locale = DEFAULT_LOCALE }: { current?: Partial<SearchFilters>; locale?: Locale }) {
  const wards = await getWards();
  const t = getMessages(locale).search;
  const types = getMessages(locale).types;
  const prices = getMessages(locale).priceRanges;
  return (
    <form
      // The fields are uncontrolled: a new URL (chip link, back button) must reset them.
      key={JSON.stringify(current ?? {})}
      action="/thue-nha-quan-7"
      method="get"
      role="search"
      noValidate
      className="mx-auto w-full max-w-3xl"
    >
      <div className="flex w-full flex-col gap-1 rounded-3xl border border-line bg-white p-2 shadow-pill sm:flex-row sm:items-center sm:gap-0 sm:rounded-full">
      <Field label={t.area} name="phuong" placeholder={t.allWards} value={current?.wardSlug}>
        {wards.map((w) => (
          <option key={w.slug} value={w.slug}>{w.name}</option>
        ))}
      </Field>
      <Divider />
      <Field label={t.type} name="loai" placeholder={t.anyType} value={current?.type}>
        {PROPERTY_TYPES.map((pt) => (
          <option key={pt.value} value={pt.value}>{types[pt.value]}</option>
        ))}
      </Field>
      <Divider />
      <Field label={t.price} name="gia" placeholder={t.anyPrice} value={current?.priceRange}>
        {PRICE_RANGES.map((p) => (
          <option key={p.value} value={p.value}>{prices[p.value]}</option>
        ))}
      </Field>
      <button
        type="submit"
        className="flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:ml-2 sm:w-12 sm:px-0 md:w-auto md:px-5"
      >
        <SearchIcon />
        <span className="sm:sr-only md:not-sr-only">{t.submit}</span>
      </button>
      </div>
      <SearchTools current={current} locale={locale} />
    </form>
  );
}

function Field({ label, name, placeholder, value, children }: {
  label: string; name: string; placeholder: string; value?: string; children: React.ReactNode;
}) {
  const id = `search-${name}`;
  return (
    <div className="flex-1 rounded-full px-5 py-2 transition-colors focus-within:bg-slate-100 hover:bg-slate-50">
      <label htmlFor={id} className="block text-xs font-semibold text-ink">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={value ?? ""}
        className="w-full cursor-pointer appearance-none bg-transparent text-sm text-ink-muted outline-none"
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
    </div>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 hidden h-8 w-px bg-line sm:block" />;
}
