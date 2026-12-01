import type { Amenity } from "@/domain/listing-features";

// Stroke icons for the amenities list (Lucide-style, 24px grid). Decorative: the label sits next to it.
const PATHS: Record<Amenity, React.ReactNode> = {
  wifi: <><path d="M5 12.5a10 10 0 0 1 14 0" /><path d="M8.5 16a5 5 0 0 1 7 0" /><path d="M2 9a15 15 0 0 1 20 0" /><path d="M12 20h.01" /></>,
  air_conditioning: <><rect x="3" y="5" width="18" height="8" rx="2" /><path d="M7 17v2M12 17v3M17 17v2" /></>,
  washing_machine: <><rect x="4" y="2" width="16" height="20" rx="2" /><circle cx="12" cy="13" r="4" /><path d="M8 6h.01M11 6h.01" /></>,
  fridge: <><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M5 10h14M9 5v2M9 13v3" /></>,
  kitchen: <><path d="M3 11h18" /><path d="M5 11v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /><path d="M9 7c0-1 1-1 1-2M14 7c0-1 1-1 1-2" /></>,
  water_heater: <><path d="M12 2s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" /></>,
  balcony: <><path d="M4 21V9l8-6 8 6v12" /><path d="M4 15h16M8 15v6M12 15v6M16 15v6" /></>,
  elevator: <><rect x="4" y="2" width="16" height="20" rx="2" /><path d="m9 9 3-3 3 3M9 15l3 3 3-3" /></>,
  parking: <><circle cx="6" cy="17" r="3" /><circle cx="18" cy="17" r="3" /><path d="M6 17h4l3-6h3l2 6M13 11l-2-4H8" /></>,
  security: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
  pets_allowed: <><circle cx="6" cy="10" r="2" /><circle cx="10" cy="5" r="2" /><circle cx="14" cy="5" r="2" /><circle cx="18" cy="10" r="2" /><path d="M12 12c-3 0-5 3-5 6a2 2 0 0 0 2 2c1 0 2-.5 3-.5s2 .5 3 .5a2 2 0 0 0 2-2c0-3-2-6-5-6z" /></>,
};

export function AmenityIcon({ name, className = "h-5 w-5" }: { name: Amenity; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
