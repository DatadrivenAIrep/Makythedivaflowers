"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { TrendPoint } from "@/lib/metrics/orders";
import type { Granularity } from "@/lib/metrics/period";
import Choices from "@/components/admin/ui/Choices";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { useWidth } from "@/components/admin/ui/useWidth";
import ChartTip from "./ChartTip";
import { CHART, bucketLabel, labelStep, money, showAxisLabel } from "./format";

type Props = { points: TrendPoint[]; granularity: Granularity; locale: string };
type Metric = "revenue" | "orders";

const H = 250, L = 54, R = 24, T = 20, B = 30;
const PH = H - T - B;

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const mag = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * mag >= v / 4) ?? 10;
  return Math.ceil(v / (step * mag)) * step * mag;
}

export default function SalesTrendChart({ points, granularity, locale }: Props) {
  const t = useTranslations("admin_metrics");
  const [metric, setMetric] = useState<Metric>("revenue");
  const [rawActive, setActive] = useState<number | null>(null);
  const [box, W] = useWidth(640);
  const PW = W - L - R;
  const title = t("trend_title_ly");
  const cur = points.map((p) => (metric === "revenue" ? p.revenueCents : p.orders));
  const prev = points.map((p) => (metric === "revenue" ? p.prevRevenueCents : p.prevOrders));
  const fmt = (v: number, compact = false) => (metric === "revenue" ? money(v, compact) : String(Math.round(v)));
  const peak = Math.max(0, ...cur, ...prev);
  // Orders: a multiple of 4 (at least 4) so the quarter ticks are distinct integers.
  const max = metric === "revenue" ? niceMax(peak) : Math.max(4, Math.ceil(peak / 4) * 4);
  const n = points.length;
  // The props can shrink under an open tooltip; never index past the end.
  const active = rawActive !== null && rawActive < n ? rawActive : null;
  const last = n - 1;
  const x = (i: number) => (n === 1 ? L + PW / 2 : L + (PW * i) / (n - 1));
  const y = (v: number) => T + PH * (1 - v / max);
  const line = (vs: number[]) => vs.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const labelEvery = labelStep(n, PW);
  const empty = n === 0 || (cur.every((v) => v === 0) && prev.every((v) => v === 0));

  function pick(clientX: number, rect: DOMRect) {
    const px = ((clientX - rect.left) / rect.width) * W;
    setActive(Math.min(last, Math.max(0, Math.round(((px - L) / PW) * (n - 1)))));
  }

  return (
    <div>
      <SectionTitle title={title}>
        <Choices look="segmented" label={title} value={metric} onChange={setMetric}
          options={[{ id: "revenue", label: t("metric_revenue") }, { id: "orders", label: t("metric_orders") }]} />
      </SectionTitle>
      {empty ? (
        <div className="flex h-40 items-center justify-center text-[15px] text-mute-600">{t("chart_empty")}</div>
      ) : (
        <div ref={box} className="relative mt-3">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            width="100%"
            height={H}
            role="img"
            aria-label={title}
            tabIndex={0}
            className="block touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-rouge/40"
            onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive((a) => a ?? last)}
            onBlur={() => setActive(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") setActive((a) => Math.min(last, Math.max(0, (a ?? last) - 1)));
              if (e.key === "ArrowRight") setActive((a) => Math.min(last, (a ?? last) + 1));
            }}
          >
            {ticks.map((v) => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={CHART.grid} strokeWidth={1} />
                <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize={CHART.text} fill={CHART.axis}>{fmt(v, true)}</text>
              </g>
            ))}
            <polygon points={`${x(0)},${y(0)} ${line(cur)} ${x(last)},${y(0)}`} fill={CHART.now} opacity={0.08} />
            <polyline points={line(prev)} fill="none" stroke={CHART.before} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <polyline points={line(cur)} fill="none" stroke={CHART.now} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) =>
              showAxisLabel(i, last, labelEvery) ? (
                <text key={p.key} x={x(i)} y={H - 8} textAnchor="middle" fontSize={CHART.text} fill={CHART.axis}>
                  {bucketLabel(p.key, granularity, locale)}
                </text>
              ) : null,
            )}
            <circle cx={x(last)} cy={y(cur[last])} r={4.5} fill={CHART.now} stroke="#FFFFFF" strokeWidth={2} />
            <text x={x(last) - 6} y={y(cur[last]) - 9} textAnchor="end" fontSize={14} fontWeight={700} fill={CHART.ink}>
              {fmt(cur[last], true)}
            </text>
            {active !== null && (
              <g>
                <line x1={x(active)} x2={x(active)} y1={T} y2={y(0)} stroke="#968D7E" strokeWidth={1} />
                <circle cx={x(active)} cy={y(prev[active])} r={4.5} fill={CHART.before} stroke="#FFFFFF" strokeWidth={2} />
                <circle cx={x(active)} cy={y(cur[active])} r={4.5} fill={CHART.now} stroke="#FFFFFF" strokeWidth={2} />
              </g>
            )}
          </svg>
          {active !== null && (
            <ChartTip x={x(active)} title={bucketLabel(points[active].key, granularity, locale)} rows={[
              { color: CHART.now, value: fmt(cur[active]), label: t("trend_this_year") },
              { color: CHART.before, value: fmt(prev[active]), label: t("trend_last_year") },
            ]} />
          )}
        </div>
      )}
      <div className="mt-2 flex gap-4 text-[13px] text-mute-600">
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-3 bg-rouge" />{t("trend_this_year")}</span>
        <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-3" style={{ background: CHART.before }} />{t("trend_last_year")}</span>
      </div>
      <table className="sr-only" aria-label={title}>
        <thead><tr><th>—</th><th>{t("trend_this_year")}</th><th>{t("trend_last_year")}</th></tr></thead>
        <tbody>
          {points.map((p, i) => (
            <tr key={p.key}><td>{bucketLabel(p.key, granularity, locale)}</td><td>{fmt(cur[i])}</td><td>{fmt(prev[i])}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
