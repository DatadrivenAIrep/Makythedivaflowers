type Props = { /** Where it points, in px from the chart's left edge. */ x: number; title: string; rows: { color: string; value: string; label: string }[] };

/** The figures under the pointer. It stops at the chart's edge instead of hanging out of the card. */
export default function ChartTip({ x, title, rows }: Props) {
  return (
    <div role="status" className="pointer-events-none absolute top-0 w-[184px] rounded-xl border border-admin-line bg-white px-3 py-2 text-[13px] shadow-admin-card"
      style={{ left: `clamp(0px, ${Math.round(x) + 10}px, calc(100% - 184px))` }}>
      <div className="text-mute-600">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2">
          <span aria-hidden className="h-[3px] w-3 shrink-0 rounded-full" style={{ background: r.color }} />
          <span className="font-bold text-ink">{r.value}</span>
          <span className="text-mute-600">{r.label}</span>
        </div>
      ))}
    </div>
  );
}
