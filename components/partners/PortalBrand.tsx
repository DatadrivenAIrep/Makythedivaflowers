import Image from "next/image";
import { SITE } from "@/data/site";

/** The logo is too small here to be read, so the name goes next to it. */
export function PortalBrand() {
  return (
    <span className="flex items-center gap-2">
      <Image src="/logo-header.webp" alt="" width={320} height={179} className="h-14 w-auto max-[359px]:h-10 mix-blend-multiply" priority />
      <span className="max-w-28 font-display text-base leading-tight tracking-tight sm:max-w-none">{SITE.merchantName}</span>
    </span>
  );
}
