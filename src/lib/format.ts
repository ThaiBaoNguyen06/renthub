// The server (Vercel) runs in UTC: always show times in Vietnam time.
const VN_TZ = "Asia/Ho_Chi_Minh";

export function formatDate(d: Date, lang: "vi-VN" | "en-GB" = "vi-VN"): string {
  return d.toLocaleDateString(lang, { timeZone: VN_TZ });
}

export function formatDateTime(d: Date): string {
  return d.toLocaleString("vi-VN", { timeZone: VN_TZ, dateStyle: "short", timeStyle: "short" });
}

/** Viewing time: "10:00, Thứ Bảy 05/12/2026" */
export function formatViewingTime(d: Date, lang: "vi-VN" | "en-GB" = "vi-VN"): string {
  const time = d.toLocaleTimeString("en-GB", { timeZone: VN_TZ, hour: "2-digit", minute: "2-digit" });
  const weekday = d.toLocaleDateString(lang, { timeZone: VN_TZ, weekday: "long" });
  const date = d.toLocaleDateString("en-GB", { timeZone: VN_TZ, day: "2-digit", month: "2-digit", year: "numeric" });
  return `${time}, ${weekday} ${date}`;
}

/** 15_000_000 → "15 triệu"; 7_500_000 → "7,5 triệu"; 800_000 → "800.000 ₫" */
export function formatPriceVnd(vnd: number): string {
  if (vnd >= 1_000_000) {
    const millions = (vnd / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
    return `${millions} triệu`;
  }
  return `${vnd.toLocaleString("vi-VN")} ₫`;
}
