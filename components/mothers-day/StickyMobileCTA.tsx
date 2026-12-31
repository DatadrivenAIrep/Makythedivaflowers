"use client";
import { useTranslations } from "next-intl";

export function StickyMobileCTA() {
  const t = useTranslations("mothers_day");
  return (
    <a
      href="#md-edit"
      data-bottom-bar
      className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-rouge px-6 py-3 text-sm font-semibold text-bone shadow-lg md:hidden active:scale-[0.97] will-change-transform transition-[transform,background-color,border-color,color,opacity] [transition-duration:var(--motion-fast)]"
    >
      {t("sticky_cta")}
    </a>
  );
}
