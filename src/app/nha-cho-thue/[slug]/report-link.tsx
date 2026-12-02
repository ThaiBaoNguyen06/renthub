import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

/** "Báo cáo tin này": Clients go to the form, guests log in first, other roles don't see it (spec §7). */
export async function ReportLink({ slug, label }: { slug: string; label: string }) {
  const user = await getCurrentUser();
  if (user && user.role !== "client") return null;
  const form = `/account/reports?tin=${encodeURIComponent(slug)}`;
  return (
    <Link
      href={user ? form : `/login?callbackUrl=${encodeURIComponent(form)}`}
      rel="nofollow"
      className="mt-6 inline-block text-sm font-medium text-red-600 underline underline-offset-2 hover:text-red-700"
    >
      {label}
    </Link>
  );
}
