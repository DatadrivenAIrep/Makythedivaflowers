import { useTranslations } from "next-intl";
import type { MetricsPayload } from "@/lib/metrics-storage";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import OrderThumb from "@/components/admin/ui/OrderThumb";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import ChannelColumns from "./ChannelColumns";
import DeltaNote from "./DeltaNote";
import { money } from "./format";

export default function SalesTab({ data, locale }: { data: MetricsPayload; locale: string }) {
  const t = useTranslations("admin_metrics");
  const s = data.sales;
  const p = s.promos;
  const topZone = Math.max(1, ...s.byZone.map((z) => z.cents));
  const promos: [string, string][] = [
    [t("promo_discounts"), money(p.discountCents)],
    [t("promo_orders"), String(p.promoOrders)],
    [t("gift_issued"), money(p.giftCardsIssuedCents)],
    [t("gift_redeemed"), money(p.giftCardRedeemedCents)],
    [t("digital_cards"), t("digital_cards_value", { pct: p.digitalCardSharePct, n: p.digitalCardOrders })],
    [t("funeral_share"), t("funeral_share_value", { pct: p.funeralSharePct, n: p.funeralOrders })],
  ];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <div className="min-w-0 lg:col-span-2">
        <Card><ChannelColumns buckets={s.channelTrend} shares={s.channels} granularity={data.period.granularity} locale={locale} /></Card>
      </div>
      <Card>
        <SectionTitle title={t("promos_title")} />
        <dl className="mt-1 divide-y divide-admin-line text-[15px]">
          {promos.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3 py-2.5">
              <dt className="text-mute-600">{label}</dt>
              <dd className="text-right font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <div className="min-w-0 lg:col-span-2">
        <Card className="@container">
          <SectionTitle title={t("products_revenue_title")} />
          {s.products.length === 0 ? <div className="mt-2"><EmptyState>{t("empty")}</EmptyState></div> : (
            <table className="mt-1 w-full text-[15px]">
              <thead>
                <tr className="border-b border-admin-line text-left text-[13px] text-mute-600 [&>th]:py-2 [&>th]:font-medium">
                  <th scope="col">{t("col_product")}</th>
                  <th scope="col" className="hidden text-right @lg:table-cell">{t("col_units")}</th>
                  <th scope="col" className="text-right">{t("col_revenue")}</th>
                  <th scope="col" className="hidden w-24 text-right @lg:table-cell">{t("col_vs_prev")}</th>
                </tr>
              </thead>
              <tbody>
                {s.products.map((x) => (
                  <tr key={x.key} className="border-b border-admin-line last:border-0 [&>td]:py-2">
                    <td>
                      <div className="flex items-center gap-3">
                        <OrderThumb src={x.thumb} size="sm" />
                        <div className="min-w-0">
                          <div className="font-bold [overflow-wrap:anywhere]">{x.key === "__custom__" ? t("custom_products") : x.name}</div>
                          {/* Narrow cards have no room for these two columns. */}
                          <div className="text-[13px] text-mute-600 @lg:hidden">{x.qty} {t("col_units").toLowerCase()} · <DeltaNote delta={x.delta} /></div>
                        </div>
                      </div>
                    </td>
                    <td className="hidden text-right @lg:table-cell">{x.qty}</td>
                    <td className="whitespace-nowrap pl-3 text-right font-display text-lg">{money(x.cents)}</td>
                    <td className="hidden text-right text-[13px] @lg:table-cell"><DeltaNote delta={x.delta} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
      <Card>
        <SectionTitle title={t("by_zone_title")} />
        {s.byZone.length === 0 ? <div className="mt-2"><EmptyState>{t("empty")}</EmptyState></div> : (
          <ul className="mt-2 space-y-3.5 text-[15px]">
            {s.byZone.map((z) => (
              <li key={z.zoneId}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{z.label} <span className="text-[13px] text-mute-600">· {t("zone_orders", { n: z.orderCount })}</span></span>
                  <b className="font-medium">{money(z.cents)}</b>
                </div>
                <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-admin-neutral">
                  <span className="block h-full rounded-full bg-rouge" style={{ width: `${Math.max(1, Math.round((z.cents / topZone) * 100))}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
