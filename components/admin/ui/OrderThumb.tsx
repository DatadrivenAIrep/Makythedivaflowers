import Image from "next/image";
import { Flower } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

const SIZE = {
  sm: { box: "h-[52px] w-[42px] rounded-lg", width: 84, height: 104, icon: 18 },
  md: { box: "h-[74px] w-[60px] rounded-xl", width: 120, height: 148, icon: 22 },
  lg: { box: "h-[84px] w-[68px] rounded-xl", width: 136, height: 168, icon: 26 },
} as const;

/** The arrangement's photo, or a quiet flower when the order has none. The name is always beside it. */
export default function OrderThumb({ src, size, className }: { src: string | null; size: keyof typeof SIZE; className?: string }) {
  const s = SIZE[size];
  if (src) return <Image src={src} alt="" width={s.width} height={s.height} className={cn(s.box, "shrink-0 object-cover", className)} />;
  return (
    <span data-testid="no-photo" className={cn(s.box, "grid shrink-0 place-items-center bg-admin-neutral text-mute-500", className)}>
      <Flower size={s.icon} aria-hidden />
    </span>
  );
}
