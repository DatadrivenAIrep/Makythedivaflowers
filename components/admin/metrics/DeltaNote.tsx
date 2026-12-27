import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp } from "@phosphor-icons/react/dist/ssr";
import type { Delta } from "@/lib/metrics/period";

/** How a figure moved. The arrow is for the eye; the word, for whoever can't see it. */
export default function DeltaNote({ delta }: { delta: Delta }) {
  const t = useTranslations("admin_metrics");
  if (delta.kind === "none") return <span>—</span>;
  if (delta.kind === "new") return <span className="font-medium text-admin-good-ink">{t("delta_new")}</span>;
  if (delta.pct === 0) return <span>= 0%</span>;
  const up = delta.pct > 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 whitespace-nowrap font-bold ${up ? "text-admin-good-ink" : "text-admin-urgent-ink"}`}>
      <Icon size={13} weight="bold" aria-hidden />
      <span className="sr-only">{t(up ? "delta_up" : "delta_down")} </span>{Math.abs(delta.pct)}%
    </span>
  );
}
