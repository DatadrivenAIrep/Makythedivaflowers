import { cn } from "@/lib/cn";

/** How much of the card is left. The amounts are always written next to it. */
export default function BalanceBar({ balanceCents, initialCents, usable = true, className }: { balanceCents: number; initialCents: number; /** False when what is left can no longer be spent: void or expired. */ usable?: boolean; className?: string }) {
  const pct = initialCents > 0 ? Math.min(100, Math.max(0, Math.round((balanceCents / initialCents) * 100))) : 0;
  return (
    <div aria-hidden className={cn("h-1.5 overflow-hidden rounded-full bg-admin-neutral", className)}>
      <span className={cn("block h-full rounded-full", usable ? "bg-rouge" : "bg-mute-500")} style={{ width: `${pct}%` }} />
    </div>
  );
}
