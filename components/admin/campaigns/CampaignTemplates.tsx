"use client";
import { useTranslations } from "next-intl";
import type { Icon } from "@phosphor-icons/react";
import {
  Heart,
  FlowerLotus,
  Flower,
  FlowerTulip,
  Cake,
  Confetti,
  Gift,
  Sun,
  Leaf,
  Sparkle,
  Truck,
  Tag,
  HandHeart,
  GraduationCap,
  Snowflake,
  ClockCountdown,
  Star,
} from "@phosphor-icons/react/dist/ssr";
import {
  CAMPAIGN_TEMPLATES,
  CAMPAIGN_TEMPLATE_CATEGORIES,
  type CampaignTemplate,
} from "@/data/campaign-templates";

const ICONS: Record<string, Icon> = {
  Heart,
  FlowerLotus,
  Flower,
  FlowerTulip,
  Cake,
  Confetti,
  Gift,
  Sun,
  Leaf,
  Sparkle,
  Truck,
  Tag,
  HandHeart,
  GraduationCap,
  Snowflake,
  ClockCountdown,
  Star,
};

export default function CampaignTemplates({
  locale,
  onPick,
  disabled,
}: {
  locale: string;
  disabled?: boolean;
  onPick: (template: CampaignTemplate) => void;
}) {
  const t = useTranslations("admin_campaigns");
  const lang: "es" | "en" = locale === "en" ? "en" : "es";
  if (CAMPAIGN_TEMPLATES.length === 0) return null;

  return (
    <div className="space-y-3">
      <p className="text-[15px] text-mute-600">{t("templates_hint")}</p>
      {CAMPAIGN_TEMPLATE_CATEGORIES.map((cat) => {
        const items = CAMPAIGN_TEMPLATES.filter((tpl) => tpl.category === cat.key);
        if (items.length === 0) return null;
        return (
          <div key={cat.key}>
            <div className="mb-1.5 text-[13px] font-medium text-mute-600">{cat.label[lang]}</div>
            {/* On a phone each category is one row that slides, so the message stays close. */}
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
              {items.map((tpl) => {
                const IconCmp = ICONS[tpl.icon] ?? Flower;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onPick(tpl)}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-ink/15 bg-white px-3.5 text-[15px] text-ink transition-colors enabled:hover:border-rouge/40 enabled:hover:bg-rouge/5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rouge disabled:opacity-50"
                  >
                    <IconCmp size={18} weight="duotone" className="text-rouge" aria-hidden />
                    {tpl.label[lang]}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
