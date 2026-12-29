"use client";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { money } from "@/components/admin/ui/money";
import type { Correction } from "@/lib/commission-statements";
import { monthName, orderRef, signedMoney, type Locale } from "./shared";

type Props = {
  locale: Locale;
  corrections: Correction[];
  busy: boolean;
  outcome: Outcome | null;
  onResolve: (correction: Correction, action: "accept" | "dismiss") => void;
};

export default function CorrectionsNotice({ locale, corrections, busy, outcome, onResolve }: Props) {
  const t = useTranslations("admin_funeral_homes");
  if (corrections.length === 0 && !outcome) return null;
  return (
    <section aria-label={t("corrections_title")}>
      <Card>
        <SectionTitle title={t("corrections_title")} />
        <Result outcome={outcome} />
        {corrections.length > 0 && (
          <>
            <p className="mt-2 text-[15px] text-mute-600">{t("corrections_accept_about")} {t("corrections_dismiss_about")}</p>
            <ul className="divide-y divide-admin-line text-[15px]">
              {corrections.map((c) => {
                const about = `correction-${c.statementId}`;
                return (
                  <li key={c.statementId} className="space-y-2 py-3 last:pb-0">
                    <div id={about}>
                      <p className="font-bold text-ink [overflow-wrap:anywhere]">
                        {c.number} · {monthName(c.month, locale)} · {t("correction_diff", { amount: signedMoney(c.diffCents) })}
                      </p>
                      <p className="text-[13px] text-mute-600">{t("correction_orders_note")}</p>
                      <ul className="text-mute-600">
                        {c.orders.map((o) => <li key={o.orderId}>{orderRef(o)}: {money(o.wasCents)} → {money(o.nowCents)}</li>)}
                      </ul>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
                      <AdminButton disabled={busy} aria-describedby={about} onClick={() => onResolve(c, "dismiss")}>{t("dismiss")}</AdminButton>
                      <AdminButton disabled={busy} aria-describedby={about} onClick={() => onResolve(c, "accept")}>{t("accept")}</AdminButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </section>
  );
}
