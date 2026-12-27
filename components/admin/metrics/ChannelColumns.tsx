"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { ChannelBucket, ChannelShare } from "@/lib/metrics/sales";
import type { Granularity } from "@/lib/metrics/period";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { useWidth } from "@/components/admin/ui/useWidth";
import ChartTip from "./ChartTip";
import { CHANNEL_COLOR, CHANNEL_ORDER, CHART, bucketLabel, labelStep, money, showAxisLabel } from "./format";

type Props = { buckets: ChannelBucket[]; shares: ChannelShare[]; granularity: Granularity; locale: string };

const H = 210, L = 54, R = 24, T = 12, B = 30;
const PH = H - T - B, GAP = 2;

export default function ChannelColumns({ buckets, shares, granularity, locale }: Props) {
  const t = useTranslations("admin_metrics");
  const [rawActive, setActive] = useState<number | null>(null);
  const [box, W] = useWidth(640);
  const PW = W - L - R;
  const active = rawActive !== null && rawActive < buckets.length ? rawActive : null;
  const totals = buckets.map((b) => CHANNEL_ORDER.reduce((s, c) => s + b[c], 0));
  const max = Math.max(1, ...totals);
  const band = PW / Math.max(1, buckets.length);
  const bw = Math.min(24, band * 0.6);
  const h = (v: number) => (PH * v) / max;
  const labelEvery = labelStep(buckets.length, PW);

  const listed = [...shares].sort((a, b) => CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel));

  return (
    <div>
      <SectionTitle title={t("channels_title")} />
      {totals.every((v) => v === 0) ? (
        <div className="flex h-40 items-center justify-center text-[15px] text-mute-600">{t("chart_empty")}</div>
      ) : (
        <div ref={box} className="relative mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="group" aria-label={t("channels_title")} className="block">
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={L} x2={W - R} y1={T + PH * (1 - f)} y2={T + PH * (1 - f)} stroke={CHART.grid} />
                <text x={L - 6} y={T + PH * (1 - f) + 4} textAnchor="end" fontSize={CHART.text} fill={CHART.axis}>{money(max * f, true)}</text>
              </g>
            ))}
            {buckets.map((b, i) => {
              const cx = L + band * (i + 0.5);
              const segs = CHANNEL_ORDER.filter((c) => b[c] > 0);
              let top = T + PH;
              return (
                <g
                  key={b.key}
                  tabIndex={0}
                  role="img"
                  aria-label={`${bucketLabel(b.key, granularity, locale)} · ${money(totals[i])}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                >
                  <rect x={cx - band / 2} y={T} width={band} height={PH} fill="transparent" />
                  {segs.map((c, k) => {
                    const segH = h(b[c]);
                    const isTop = k === segs.length - 1;
                    top -= segH;
                    return (
                      <rect
                        key={c}
                        x={cx - bw / 2}
                        y={top}
                        width={bw}
                        height={Math.max(0.5, segH - (isTop ? 0 : GAP))}
                        rx={isTop ? 4 : 0}
                        fill={CHANNEL_COLOR[c]}
                        opacity={active === null || active === i ? 1 : 0.55}
                      />
                    );
                  })}
                  {showAxisLabel(i, buckets.length - 1, labelEvery) && (
                    <text x={cx} y={H - 8} textAnchor="middle" fontSize={CHART.text} fill={CHART.axis}>{bucketLabel(b.key, granularity, locale)}</text>
                  )}
                </g>
              );
            })}
          </svg>
          {active !== null && (
            <ChartTip x={L + band * (active + 0.5)} title={`${bucketLabel(buckets[active].key, granularity, locale)} · ${money(totals[active])}`}
              rows={CHANNEL_ORDER.filter((c) => buckets[active][c] > 0).map((c) => ({ color: CHANNEL_COLOR[c], value: money(buckets[active][c]), label: t(`channel_${c}`) }))} />
          )}
        </div>
      )}
      <ul className="mt-3 grid gap-x-8 text-[15px] sm:grid-cols-2">
        {listed.map((s) => (
          <li key={s.channel} className="flex items-center gap-2.5 border-b border-admin-line py-2">
            <span aria-hidden data-color={CHANNEL_COLOR[s.channel]} className="size-3 shrink-0 rounded-[4px]" style={{ background: CHANNEL_COLOR[s.channel] }} />
            <span>{t(`channel_${s.channel}`)} {s.sharePct}%</span>
            {s.shareDeltaPts !== null && s.shareDeltaPts !== 0 && (
              <span className={`text-[13px] ${s.shareDeltaPts > 0 ? "text-admin-good-ink" : "text-admin-urgent-ink"}`}>
                {t("share_pts", { sign: s.shareDeltaPts > 0 ? "+" : "−", pts: Math.abs(s.shareDeltaPts) })}
              </span>
            )}
            <b className="ml-auto font-medium">{money(s.cents)}</b>
          </li>
        ))}
      </ul>
      <table className="sr-only" aria-label={t("channels_title")}>
        <tbody>
          {shares.map((s) => (
            <tr key={s.channel}><td>{t(`channel_${s.channel}`)}</td><td>{money(s.cents)}</td><td>{s.sharePct}%</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
