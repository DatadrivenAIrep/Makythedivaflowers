"use client";
import { useTranslations } from "next-intl";
import { formatDate } from "@/lib/format-datetime";
import EmptyState from "@/components/admin/ui/EmptyState";
import { money } from "@/components/admin/ui/money";
import type { LedgerView } from "@/lib/house-account-detail";
import type { AccountPaymentMethod } from "@/types/house-account";

type Props = { locale: string; entries: LedgerView[]; onOpenOrder: (orderId: string) => void };
const METHOD_KEY: Record<AccountPaymentMethod, string> = {
  cash: "method_cash", zelle: "method_zelle", ach: "method_ach", check: "method_check", "card-terminal": "method_card_terminal", stripe: "method_stripe",
};

export default function LedgerTable({ locale, entries, onOpenOrder }: Props) {
  const t = useTranslations("admin_accounts");
  if (entries.length === 0) return <EmptyState>{t("led_empty")}</EmptyState>;
  return (
    <div className="@container">
      <table className="w-full text-[15px]">
        <thead>
          <tr className="border-b border-admin-line text-left text-[13px] text-mute-600 [&>th]:py-2 [&>th]:font-medium">
            <th scope="col" className="hidden w-32 @xl:table-cell">{t("led_date")}</th>
            <th scope="col">{t("led_detail")}</th>
            <th scope="col" className="text-right">{t("led_amount")}</th>
            <th scope="col" className="hidden w-32 text-right @xl:table-cell">{t("led_running")}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id} className="border-b border-admin-line align-top last:border-0 [&>td]:py-3">
              <td className="hidden whitespace-nowrap text-mute-600 @xl:table-cell">{formatDate(e.createdAt, locale)}</td>
              <td className="pr-3">
                <span className="font-bold">{t(`kind_${e.kind}`)}{e.method ? ` · ${t(METHOD_KEY[e.method])}` : ""}</span>
                {e.orderId && (
                  <button type="button" onClick={() => onOpenOrder(e.orderId!)} className="-my-3 ml-1 inline-flex min-h-11 min-w-11 items-center justify-center px-1 underline decoration-ink/25 underline-offset-[3px] hover:decoration-ink focus-visible:outline-2 focus-visible:outline-rouge">
                    #{e.orderId.slice(-6)}
                  </button>
                )}
                {!e.statementId && e.kind !== "payment" && <span className="ml-1 inline-block rounded-full bg-admin-neutral px-2.5 py-0.5 text-[13px] text-admin-neutral-ink">{t("unbilled")}</span>}
                {e.note && <span className="block text-[13px] text-mute-600 [overflow-wrap:anywhere]">{e.note}</span>}
                <span className="block text-[13px] text-mute-600 @xl:hidden">{formatDate(e.createdAt, locale)}</span>
              </td>
              <td className="whitespace-nowrap text-right">
                <span className={`font-display text-lg ${e.amountCents < 0 ? "text-admin-good-ink" : ""}`}>{money(e.amountCents)}</span>
                <span className="block text-[13px] text-mute-600 @xl:hidden">{t("led_running")}: {money(e.runningCents)}</span>
              </td>
              <td className="hidden whitespace-nowrap text-right font-display text-lg text-mute-600 @xl:table-cell">{money(e.runningCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
