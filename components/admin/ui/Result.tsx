import Notice from "@/components/admin/ui/Notice";

/** How the last thing pressed in this block turned out. */
export type Outcome = { ok: boolean; text: string; action?: React.ReactNode };

export default function Result({ outcome, className = "mt-3" }: { outcome: Outcome | null | undefined; className?: string }) {
  if (!outcome) return null;
  if (!outcome.ok) return <div className={className}><Notice action={outcome.action}>{outcome.text}</Notice></div>;
  return <p role="status" className={`${className} text-[15px] font-medium text-admin-good-ink`}>{outcome.text}</p>;
}
