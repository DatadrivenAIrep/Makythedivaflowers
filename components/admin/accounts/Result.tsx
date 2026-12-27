import Notice from "@/components/admin/ui/Notice";

/** How the last thing pressed in this block turned out. */
export type Outcome = { ok: boolean; text: string };

export default function Result({ outcome }: { outcome: Outcome | null | undefined }) {
  if (!outcome) return null;
  if (!outcome.ok) return <div className="mt-3"><Notice>{outcome.text}</Notice></div>;
  return <p role="status" className="mt-3 text-[15px] font-medium text-admin-good-ink">{outcome.text}</p>;
}
