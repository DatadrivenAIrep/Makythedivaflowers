/** `small` is for values that are words or dates, not figures. */
export type Stat = { id: string; label: string; value: string; note?: string; highlight?: boolean; small?: boolean };

/** Headline figures in one divided card: two by two on phones, a single row from 640 px. */
export default function StatBand({ items }: { items: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-admin-card border border-admin-line bg-admin-line shadow-admin-card sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
      {items.map((s) => (
        <div key={s.id} className="bg-white px-4 py-3 last:odd:col-span-2 sm:px-4 sm:py-3.5 sm:last:odd:col-span-1 lg:px-5">
          <dt className="text-[13px] text-mute-500">{s.label}</dt>
          <dd data-testid={`stat-${s.id}`} className={`font-display ${s.small ? "text-lg leading-[1.8]" : "text-[26px] leading-tight sm:text-[28px]"} ${s.highlight ? "text-rouge" : "text-ink"}`}>{s.value}</dd>
          {s.note && <dd className="text-[13px] text-mute-600">{s.note}</dd>}
        </div>
      ))}
    </dl>
  );
}
