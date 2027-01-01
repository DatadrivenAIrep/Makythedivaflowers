"use client";
import { useTranslations } from "next-intl";
import { AskAbout } from "@/components/partners/AskAbout";
import { ImageSquare } from "@phosphor-icons/react/dist/ssr";
import type { OpenPhoto } from "@/components/partners/PortalPhoto";
import { cn } from "@/lib/cn";
import { commissionMoney } from "@/lib/commission-format";
import { formatDateOnly } from "@/lib/format-datetime";
import type { PortalOrder } from "@/lib/partner-portal-view";
import type { Locale } from "@/types/locale";

type Props = { locale: Locale; slug: string; order: PortalOrder; onPhoto: (photo: OpenPhoto) => void };

export function PortalOrderRow({ locale, slug, order, onPhoto }: Props) {
  const t = useTranslations("partner_portal.orders");
  const tPhoto = useTranslations("partner_portal.photo");
  const title = order.title[locale];
  const { photoUrl } = order;
  const facts = [order.number !== null && `#${order.number}`, t(`via_${order.via}`), order.report && t("report", { number: order.report })];

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 border-b border-ink/10 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)_8rem] md:gap-x-8">
      <div className="col-start-1 row-start-1 [overflow-wrap:anywhere]">
        <p className="text-lg font-medium leading-snug">{title}</p>
        <p className="mt-0.5 text-base leading-snug text-ink/75">{order.recipientName ?? t(`method_${order.method}`)}</p>
      </div>
      <div className="col-span-2 row-start-2 text-base leading-relaxed text-ink/75 md:col-span-1 md:col-start-2 md:row-start-1">
        <p>
          <span className={cn(order.status !== "void" && "text-ink")}>{t(order.status)}</span> · {formatDateOnly(order.dueDate, locale)}
        </p>
        <p>{facts.filter(Boolean).join(" · ")}</p>
        {photoUrl && (
          <button
            type="button"
            aria-label={`${tPhoto("open")}: ${title}`}
            onClick={(e) => onPhoto({ url: photoUrl, title, opener: e.currentTarget })}
            className="mr-6 inline-flex min-h-11 items-center gap-2 text-ink underline underline-offset-4"
          >
            <ImageSquare aria-hidden size={20} weight="light" />
            {tPhoto("open")}
          </button>
        )}
        {order.number !== null && <AskAbout locale={locale} slug={slug} about={{ orderNumber: order.number }} name={`#${order.number}`} />}
      </div>
      <div className="col-start-2 row-start-1 whitespace-nowrap text-right md:col-start-3">
        <p className={cn("text-lg font-medium leading-snug", order.status === "void" && "font-normal text-ink/75")}>
          {order.estimated && (
            <>
              <span className="sr-only">{t("estimated")} </span>~
            </>
          )}
          {commissionMoney(order.commissionCents, locale)}
        </p>
        <p className="mt-0.5 text-sm leading-snug text-ink/75">{t("base", { amount: commissionMoney(order.baseCents, locale) })}</p>
      </div>
    </li>
  );
}
