import Image from "next/image";
import { listingImageUrl } from "@/lib/image-url";

/** Round profile picture, or the first letter of the (Vietnamese) given name. Decorative: the name is written next to it. */
export function Avatar({ name, path, className = "h-12 w-12 text-lg" }: { name: string; path: string | null; className?: string }) {
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-ink font-semibold uppercase text-white ${className}`}>
      {path
        ? <Image src={listingImageUrl(path)} alt="" fill sizes="96px" className="object-cover" />
        : name.trim().split(/\s+/).at(-1)?.[0]}
    </span>
  );
}
