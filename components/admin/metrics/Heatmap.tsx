import { useTranslations } from "next-intl";
import { SLOT_ORDER } from "@/lib/tv-slots";
import type { Heatmap } from "@/lib/metrics/operations";

// One hue, light → dark (sequential): more orders, darker rose.
const RAMP = ["#F7E6EC", "#EFC6D3", "#E09AB1", "#CB5F84", "#B8345E"];

export default function HeatmapGrid({ heatmap }: { heatmap: Heatmap }) {
  const t = useTranslations("admin_metrics");
  const max = Math.max(1, ...heatmap.counts.flat());
  const step = (v: number) => (v === 0 ? -1 : Math.min(RAMP.length - 1, Math.floor((v / max) * (RAMP.length - 1) + 1e-9)));
  return (
    <table className="w-full border-separate text-center text-[13px]" style={{ borderSpacing: 3 }}>
      <thead>
        <tr>
          <td />
          {heatmap.counts.map((_, d) => <th key={d} scope="col" className="pb-1 font-medium text-mute-600">{t(`weekday_${d}`)}</th>)}
        </tr>
      </thead>
      <tbody>
        {SLOT_ORDER.map((slot, s) => (
          <tr key={slot}>
            <th scope="row" className="pr-1.5 text-left font-medium text-mute-600">{t(`slot_${slot}`)}</th>
            {heatmap.counts.map((row, d) => {
              const k = step(row[s]);
              return (
                <td key={d} className="h-10 rounded-lg font-medium" style={{ background: k < 0 ? "#EDE8E0" : RAMP[k], color: k >= 4 ? "#FFFFFF" : "#0E0D0C" }}>
                  {row[s]}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
