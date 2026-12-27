"use client";
import { useTranslations } from "next-intl";

const SIZE = {
  lg: { box: "size-[58px] rounded-2xl", figure: "text-2xl", today: "text-[15px]" },
  sm: { box: "size-11 rounded-xl", figure: "text-lg", today: "text-[13px]" },
} as const;

/** How many days are left, large enough to scan down a list; today stands out. */
export default function DaysBox({ days, size = "sm" }: { days: number; size?: keyof typeof SIZE }) {
  const t = useTranslations("admin_customers");
  const s = SIZE[size];
  if (days === 0) return <span className={`${s.box} ${s.today} grid shrink-0 place-items-center bg-rouge font-bold text-white`}>{t("date_today")}</span>;
  return (
    <span className={`${s.box} flex shrink-0 flex-col items-center justify-center bg-admin-brand text-admin-brand-ink`}>
      <span aria-hidden className={`font-display leading-none ${s.figure}`}>{days}</span>
      <span aria-hidden className="text-[13px] leading-none">{t("days_unit", { days })}</span>
      <span className="sr-only">{t("date_in_days", { days })}</span>
    </span>
  );
}
