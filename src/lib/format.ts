// The server (Vercel) runs in UTC: always show times in Vietnam time.
const VN_TZ = "Asia/Ho_Chi_Minh";

export function formatDate(d: Date, lang: "vi-VN" | "en-GB" = "vi-VN"): string {
  return d.toLocaleDateString(lang, { timeZone: VN_TZ });
}

export function formatDateTime(d: Date): string {
  return d.toLocaleString("vi-VN", { timeZone: VN_TZ, dateStyle: "short", timeStyle: "short" });
}

/** 15_000_000 → "15 triệu"; 7_500_000 → "7,5 triệu"; 800_000 → "800.000 ₫" */
export function formatPriceVnd(vnd: number): string {
  if (vnd >= 1_000_000) {
    const millions = (vnd / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
    return `${millions} triệu`;
  }
  return `${vnd.toLocaleString("vi-VN")} ₫`;
}
