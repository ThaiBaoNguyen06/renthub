import { connection } from "next/server";
import { bookableDays, toStartsAt } from "@/domain/viewing";

/** Options for the viewing form. They depend on the current time, so never prerender or prefetch them. */
export async function viewingDayOptions(lang: "vi-VN" | "en-GB" = "vi-VN") {
  await connection();
  return bookableDays(new Date()).map((d) => ({
    ...d,
    label: toStartsAt(d.date, "12:00").toLocaleDateString(lang, {
      timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "2-digit", month: "2-digit",
    }),
  }));
}
