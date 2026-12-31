"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Choices from "@/components/admin/ui/Choices";
import Field from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import { money } from "@/components/admin/ui/money";
import type { CommissionStatement, PayoutMethod } from "@/lib/commission-statements";
import { isRealDay } from "@/lib/format-datetime";
import { shopDateStr } from "@/lib/tv-slots";
import { monthName, type Locale } from "./shared";

export const PAYOUT_METHODS: PayoutMethod[] = ["check", "zelle", "ach", "cash"];

type Props = {
  locale: Locale;
  homeName: string;
  statement: CommissionStatement;
  busy: boolean;
  /** The page may be out of date: nothing is sent until it is read again. */
  stale: boolean;
  /** Why it was not sent, or why it cannot be: what is typed stays. */
  error: string | null;
  onReload: () => void;
  onSubmit: (body: { action: "pay"; paidOn: string; method: PayoutMethod; reference?: string }) => void;
  onClose: () => void;
};

export default function PayoutModal({ locale, homeName, statement, busy, stale, error, onReload, onSubmit, onClose }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const [paidOn, setPaidOn] = useState(() => shopDateStr(new Date()));
  const [method, setMethod] = useState<PayoutMethod>("check");
  const [reference, setReference] = useState("");
  const amount = money(statement.totalCents);
  // The server refuses the same two, in the shop's own day.
  const today = shopDateStr(new Date());
  const first = `${statement.month}-01`;
  const dateError = !isRealDay(paidOn) ? undefined
    : paidOn > today ? t("error_paid_future")
    : paidOn < first ? t("error_paid_early")
    : undefined;
  const dateOk = isRealDay(paidOn) && !dateError;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (dateOk && !stale) onSubmit({ action: "pay", paidOn, method, reference: reference.trim() || undefined });
  }

  return (
    <Modal title={t("payout_title", { number: statement.number })} closeLabel={t("close")} onClose={onClose} dismissible={!busy} footer={
      <div className="space-y-3">
        {error && <Notice action={stale && <AdminButton onClick={onReload}>{t("retry")}</AdminButton>}>{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
          <AdminButton type="submit" form="payout" variant="primary" disabled={busy || stale || !dateOk}>{t("payout_submit", { amount })}</AdminButton>
        </div>
      </div>
    }>
      <form id="payout" onKeyDown={ignoreHeldEnter} onSubmit={submit} className="space-y-4">
        <p className="text-[15px] text-ink [overflow-wrap:anywhere]">{t("payout_about", { home: homeName, number: statement.number, month: monthName(statement.month, locale), amount })}</p>
        <Field type="date" label={t("payout_date")} value={paidOn} min={first} max={today} error={dateError} readOnly={busy} onChange={(e) => setPaidOn(e.target.value)} />
        <Choices showLabel label={t("payout_method")} value={method} onChange={setMethod}
          options={PAYOUT_METHODS.map((id) => ({ id, label: t(`method_${id}`) }))} />
        <Field label={t("payout_reference")} maxLength={120} value={reference} readOnly={busy} onChange={(e) => setReference(e.target.value)} />
      </form>
    </Modal>
  );
}
