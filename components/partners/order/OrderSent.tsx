"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CallToday } from "@/components/partners/order/CallToday";
import { CopyLink } from "@/components/partners/order/CopyLink";
import { PORTAL_BUTTON, PORTAL_H1, PORTAL_LINK } from "@/components/partners/styles";
import { formatPhoneUS } from "@/lib/format";
import type { PortalRequest } from "@/lib/partner-request-view";
import { shopDateStr } from "@/lib/tv-slots";
import type { Locale } from "@/types/locale";

type Props = {
  locale: Locale;
  slug: string;
  request: PortalRequest;
  headingRef: React.Ref<HTMLHeadingElement>;
  onAnother: () => void;
};

export function OrderSent({ locale, slug, request, headingRef, onAnother }: Props) {
  const t = useTranslations("partner_portal.order");
  const { payUrl, payerName: name, send: { outcome } } = request;
  const about = { name, phone: formatPhoneUS(request.payerPhone) };
  const unsent = outcome === "blocked" || outcome === "failed" || outcome === "not_sent";

  let title: string;
  let lines: string[];
  if (!payUrl) [title, lines] = [t("closed_title"), [t("closed_about")]];
  else if (unsent) [title, lines] = [t("unsent_title"), [t("unsent_saved"), t(`unsent_${outcome}`, about)]];
  else if (outcome === "unconfirmed") [title, lines] = [t("unconfirmed_title"), [t("unconfirmed_about", about)]];
  else [title, lines] = [t("sent_title", about), [t("sent_about", about)]];

  return (
    <div data-testid="order-sent" className="max-w-xl">
      <h1 ref={headingRef} tabIndex={-1} className={`${PORTAL_H1} outline-none [overflow-wrap:anywhere]`}>{title}</h1>
      {lines.map((line) => <p key={line} className="mt-4 text-lg leading-relaxed [overflow-wrap:anywhere]">{line}</p>)}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {payUrl && <CopyLink url={payUrl} primary={unsent} />}
        <button type="button" onClick={onAnother} className={PORTAL_BUTTON}>{t("another")}</button>
      </div>
      <Link href={`/${locale}/partners/${slug}`} className={`${PORTAL_LINK} mt-4`}>{t("go_home")}</Link>
      {payUrl && request.dueDate === shopDateStr(new Date()) && <div className="mt-6"><CallToday /></div>}
    </div>
  );
}
