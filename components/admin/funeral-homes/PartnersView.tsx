"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import OrderDetailDrawer from "@/components/admin/dashboard/OrderDetailDrawer";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import { money } from "@/components/admin/ui/money";
import type { Overview } from "@/lib/funeral-partner-overview";
import NewPartnerModal from "./NewPartnerModal";
import PartnerAttention from "./PartnerAttention";
import PartnerStatusTag from "./PartnerStatusTag";

type Props = { locale: "en" | "es"; initial: Overview };

export default function PartnersView({ locale, initial }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const [data, setData] = useState(initial);
  const [stale, setStale] = useState(false);
  const [creating, setCreating] = useState(false);
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);
  const reqId = useRef(0);

  async function refresh() {
    const id = ++reqId.current;
    try {
      const res = await fetch("/api/admin/funeral-homes/overview", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as Overview;
      if (id !== reqId.current) return;
      setData(next);
      setStale(false);
    } catch {
      if (id === reqId.current) setStale(true);
    }
  }

  function answered(orderId: string) {
    setData((d) => ({ ...d, possible: d.possible.filter((p) => p.orderId !== orderId) }));
    void refresh();
  }

  const { partners } = data;
  const total = (key: "monthSalesCents" | "monthCommissionCents") => money(partners.reduce((sum, p) => sum + p[key], 0));

  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <Link href={`/${locale}/admin/dashboard`} className="mb-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] text-rouge hover:underline">
        <ArrowLeft size={16} weight="bold" aria-hidden /> {t("back_to_dashboard")}
      </Link>
      <PageHeading wide title={t("title")}
        description={partners.length > 0 ? t("month_totals", { sales: total("monthSalesCents"), commission: total("monthCommissionCents") }) : t("subtitle")}
        actions={<AdminButton variant="outline" icon={Plus} onClick={() => setCreating(true)}>{t("new_partner")}</AdminButton>} />

      <div className="mt-5 flex flex-col gap-4">
        {stale && <Notice action={<AdminButton onClick={() => void refresh()}>{t("retry")}</AdminButton>}>{t("list_stale")}</Notice>}

        <PartnerAttention locale={locale} data={data} onAnswered={answered} onOpenOrder={setOpenOrderId} />

        <Card className={partners.length === 0 ? undefined : "@container p-0 sm:px-0"}>
          {partners.length === 0 ? <EmptyState>{t("empty")}</EmptyState> : (
            <table className="w-full text-[15px]">
              <thead>
                <tr className="border-b border-admin-line text-left text-[13px] text-mute-600 [&>th]:px-4 [&>th]:py-3 [&>th]:font-medium @3xl:[&>th]:px-5">
                  <th scope="col">{t("col_name")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_status")}</th>
                  <th scope="col" className="hidden text-right @3xl:table-cell">{t("col_sales")}</th>
                  <th scope="col" className="hidden text-right @3xl:table-cell">{t("col_commission")}</th>
                  <th scope="col" className="text-right">{t("col_due")}</th>
                </tr>
              </thead>
              <tbody>
                {partners.map((p) => (
                  <tr key={p.id} className="border-b border-admin-line align-top transition-colors last:border-0 hover:bg-admin-soft @3xl:align-middle [&>td]:px-4 [&>td]:py-2.5 @3xl:[&>td]:px-5">
                    <td>
                      <Link href={`/${locale}/admin/funeral-homes/${p.id}`} className="inline-flex min-h-11 min-w-11 items-center font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink">{p.name}</Link>
                      {p.waitingRequests > 0 && <p className="mb-1 text-[13px] font-bold text-admin-attention-ink">{t("waiting_count", { count: p.waitingRequests })}</p>}
                      {/* Narrow cards have no room for the other columns. */}
                      <div className="@3xl:hidden">
                        <PartnerStatusTag status={p.status} />
                        <p className="mt-1 text-[13px] text-mute-600">{t("col_sales")}: <span className="whitespace-nowrap">{money(p.monthSalesCents)}</span></p>
                        <p className="text-[13px] text-mute-600">{t("col_commission")}: <span className="whitespace-nowrap">{money(p.monthCommissionCents)}</span></p>
                      </div>
                    </td>
                    <td className="hidden @3xl:table-cell"><PartnerStatusTag status={p.status} /></td>
                    <td className="hidden whitespace-nowrap text-right text-mute-600 @3xl:table-cell">{money(p.monthSalesCents)}</td>
                    <td className="hidden whitespace-nowrap text-right text-mute-600 @3xl:table-cell">{money(p.monthCommissionCents)}</td>
                    <td className={`whitespace-nowrap text-right font-display text-lg leading-[44px] @3xl:text-xl @3xl:leading-normal ${p.dueCents > 0 ? "text-ink" : "text-mute-600"}`}>{money(p.dueCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {creating && (
        <NewPartnerModal locale={locale} candidates={data.candidates} onStale={() => void refresh()}
          onClose={() => { setCreating(false); void refresh(); }} />
      )}
      {openOrderId && <OrderDetailDrawer orderId={openOrderId} onClose={() => { setOpenOrderId(null); void refresh(); }} onChanged={() => void refresh()} />}
    </div>
  );
}
