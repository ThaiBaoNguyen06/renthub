/** Red number for unread messages / waiting conversations. Nothing at 0. */
export function UnreadBadge({ count, label, className = "" }: { count: number; label: string; className?: string }) {
  if (count === 0) return null;
  return (
    <span className={`grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-rose-600 px-1 text-[11px] font-semibold text-white ${className}`}>
      {count > 99 ? "99+" : count}<span className="sr-only"> {label}</span>
    </span>
  );
}
