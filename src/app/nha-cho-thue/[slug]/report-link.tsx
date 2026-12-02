import Link from "next/link";
import { getSession } from "@/lib/auth";

/** "Báo cáo tin này": Clients go to the form, guests log in first, other roles don't see it (spec §7). */
export async function ReportLink({ slug, label }: { slug: string; label: string }) {
  const session = await getSession();
  if (session && session.user.role !== "client") return null;
  const form = `/account/reports?tin=${encodeURIComponent(slug)}`;
  return (
    <Link
      href={session ? form : `/login?callbackUrl=${encodeURIComponent(form)}`}
      rel="nofollow"
      className="mt-6 inline-block text-sm font-medium text-red-600 underline underline-offset-2 hover:text-red-700"
    >
      {label}
    </Link>
  );
}
