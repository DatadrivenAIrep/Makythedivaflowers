export type Stat = { id: string; label: string; value: string };

/** Headline figures side by side in one divided card. */
export default function StatBand({ items }: { items: Stat[] }) {
  return (
    <dl className="mb-6 flex w-fit divide-x divide-admin-line rounded-admin-card border border-admin-line bg-white shadow-admin-card">
      {items.map((s) => (
        <div key={s.id} className="px-5 py-3.5">
          <dt className="text-[13px] text-mute-500">{s.label}</dt>
          <dd data-testid={`stat-${s.id}`} className="font-display text-[28px] leading-tight text-ink">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
