"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { formatClock } from "@/lib/format";
import { formatDateOnly } from "@/lib/format-datetime";
import type { Overview } from "@/lib/funeral-partner-overview";
import { shopDateStr } from "@/lib/tv-slots";
import { errorKey } from "./errors";
import { monthName, orderRef } from "./shared";

type Props = {
  locale: "en" | "es";
  data: Overview;
  onAnswered: (orderId: string) => void;
  onOpenOrder: (orderId: string) => void;
};

const ROW = "flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-admin-line py-3 last:border-0 last:pb-0";
const LINK = "inline-flex min-h-11 min-w-0 items-center font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink";

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <SectionTitle title={title} />
      <ul className="text-[15px]">{children}</ul>
    </Card>
  );
}

export default function PartnerAttention({ locale, data, onAnswered, onOpenOrder }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<{ orderId: string; key: string } | null>(null);
  // State arrives a beat late: a second press in the same instant would answer twice.
  const inFlight = useRef(false);
  const today = shopDateStr(new Date());
  const href = (homeId: string) => `/${locale}/admin/funeral-homes/${homeId}`;

  async function answer(orderId: string, body: { homeId: string; via: "confirmed" } | { homeId: null }) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/referral`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) onAnswered(orderId);
      else setFailed({ orderId, key: await errorKey(res) });
    } catch {
      setFailed({ orderId, key: "error_answer_no_answer" });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const address = (homeId: string, homeName: string) => {
    const home = data.partners.find((p) => p.id === homeId);
    return home ? `${home.address.street1}, ${home.address.city}` : homeName;
  };

  return (
    <>
      {data.unpaidSoon.length > 0 && (
        <Block title={t("unpaid_soon_title")}>
          {data.unpaidSoon.map((r) => (
            <li key={r.requestId} className={ROW}>
              <div className="min-w-0 flex-[1_1_240px] [overflow-wrap:anywhere]">
                <div className="flex flex-wrap items-center gap-x-3">
                  <Link href={href(r.homeId)} className={LINK}>{r.homeName}</Link>
                  <StatusTag tone={r.soon === "today" ? "urgent" : "attention"}>{t(`request_${r.soon}`)}, {formatClock(r.dueTime, locale)}</StatusTag>
                </div>
                <p className="text-mute-600">{t("request_for", { name: r.recipientName })} · {t("request_payer", { name: r.payerName })}</p>
              </div>
              <span className="ml-auto whitespace-nowrap text-right font-display text-lg text-ink">{money(r.totalCents)}</span>
            </li>
          ))}
        </Block>
      )}

      {data.possible.length > 0 && (
        <Block title={t("possible_title")}>
          {data.possible.map((p) => {
            const about = `about-${p.orderId}`;
            return (
              <li key={p.orderId} className={ROW}>
                <div id={about} className="min-w-0 flex-[1_1_240px] [overflow-wrap:anywhere]">
                  <p className="font-bold text-ink">
                    {orderRef(p)} · {formatDateOnly(shopDateStr(new Date(p.createdAt)), locale)} · {p.recipientName ? t("for_name", { name: p.recipientName }) : t("kind_delivery")}
                  </p>
                  <p className="text-mute-600">{t("possible_question", { home: p.homeName, address: address(p.homeId, p.homeName) })}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <AdminButton className="min-w-24" disabled={busy} aria-describedby={about} onClick={() => void answer(p.orderId, { homeId: null })}>{t("no")}</AdminButton>
                  <AdminButton className="min-w-24" disabled={busy} aria-describedby={about} onClick={() => void answer(p.orderId, { homeId: p.homeId, via: "confirmed" })}>{t("yes")}</AdminButton>
                </div>
                {failed?.orderId === p.orderId && <div className="w-full"><Notice>{t(failed.key)}</Notice></div>}
              </li>
            );
          })}
        </Block>
      )}

      {data.undelivered.length > 0 && (
        <Block title={t("undelivered_title")}>
          {data.undelivered.map((u) => (
            <li key={u.orderId} className={ROW}>
              <div className="min-w-0 flex-[1_1_240px] [overflow-wrap:anywhere]">
                <p className="font-bold text-ink">{orderRef(u)} · {u.recipientName ?? t(`kind_${u.method}`)}</p>
                <p className="text-mute-600">{u.homeName} · {t("undelivered_due", { date: formatDateOnly(u.dueDate, locale) })}</p>
              </div>
              <AdminButton aria-label={`${t("open_order")} ${orderRef(u)} · ${u.recipientName ?? t(`kind_${u.method}`)}`} onClick={() => onOpenOrder(u.orderId)}>
                {t("open_order")}
              </AdminButton>
            </li>
          ))}
        </Block>
      )}

      {data.toClose.length > 0 && (
        <Block title={t("to_close_title")}>
          {data.toClose.map((c) => (
            <li key={`${c.homeId}-${c.month}`} className={ROW}>
              <Link href={href(c.homeId)} className={LINK}>{c.homeName} · {monthName(c.month, locale)}</Link>
            </li>
          ))}
        </Block>
      )}

      {data.toPay.length > 0 && (
        <Block title={t("to_pay_title")}>
          {data.toPay.map((s) => (
            <li key={s.statementId} className={ROW}>
              <div className="min-w-0 flex-[1_1_200px]">
                <Link href={href(s.homeId)} className={LINK}>{s.homeName} · {s.number}</Link>
                <p className="flex flex-wrap items-center gap-2 text-mute-600">
                  {t("pay_by", { date: formatDateOnly(s.dueDate, locale) })}
                  {s.dueDate < today && <StatusTag tone="urgent">{t("overdue")}</StatusTag>}
                </p>
              </div>
              <span className="ml-auto whitespace-nowrap text-right font-display text-lg text-ink">{money(s.totalCents)}</span>
            </li>
          ))}
        </Block>
      )}
    </>
  );
}
