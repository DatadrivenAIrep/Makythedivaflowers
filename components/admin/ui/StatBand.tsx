export type Stat = { id: string; label: string; value: string; highlight?: boolean };

/** Headline figures in one divided card: two by two on phones, a single row from 640 px. */
export default function StatBand({ items }: { items: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-admin-card border border-admin-line bg-admin-line shadow-admin-card sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
      {items.map((s) => (
        <div key={s.id} className="bg-white px-4 py-3 sm:px-5 sm:py-3.5">
          <dt className="whitespace-nowrap text-[13px] text-mute-500">{s.label}</dt>
          <dd data-testid={`stat-${s.id}`} className={`font-display text-[26px] leading-tight sm:text-[28px] ${s.highlight ? "text-rouge" : "text-ink"}`}>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
