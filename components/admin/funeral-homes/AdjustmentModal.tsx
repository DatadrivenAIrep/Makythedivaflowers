"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Choices from "@/components/admin/ui/Choices";
import Field from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import { money, readAmount } from "@/components/admin/ui/money";
import { ADJUSTMENT_MAX_CENTS, REASON_MAX, REASON_MIN } from "@/lib/commission";

type Props = {
  homeName: string;
  /** The month it will go into, in words. */
  month: string;
  busy: boolean;
  /** The page may be out of date: nothing is sent until it is read again. */
  stale: boolean;
  /** Set when it was not confirmed: what is typed stays. */
  error: string | null;
  onReload: () => void;
  onSubmit: (body: { id: string; amountCents: number; reason: string }) => void;
  onClose: () => void;
};

export default function AdjustmentModal({ homeName, month, busy, stale, error, onReload, onSubmit, onClose }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const [sign, setSign] = useState<"add" | "subtract">("add");
  const [text, setText] = useState("");
  const [reason, setReason] = useState("");
  // One per open form, so that sending it again cannot add the money twice.
  const [id] = useState(() => crypto.randomUUID());
  const amountRef = useRef<HTMLInputElement>(null);
  const cents = readAmount(text);
  const amountOk = cents !== null && cents > 0 && cents <= ADJUSTMENT_MAX_CENTS;
  const valid = amountOk && reason.trim().length >= REASON_MIN;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // The lock against a second press is the caller's.
    if (valid) onSubmit({ id, amountCents: sign === "add" ? cents : -cents, reason: reason.trim() });
  }

  return (
    <Modal title={t("adjustment_title")} closeLabel={t("close")} onClose={onClose} dismissible={!busy} initialFocus={amountRef} footer={
      <div className="space-y-3">
        {error && <Notice action={stale && <AdminButton onClick={onReload}>{t("retry")}</AdminButton>}>{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
          <AdminButton type="submit" form="adjustment" variant="primary" disabled={busy || stale || !valid}>
            {amountOk ? t(`adjustment_${sign}_amount`, { amount: money(cents) }) : t(`adjustment_${sign}`)}
          </AdminButton>
        </div>
      </div>
    }>
      <form id="adjustment" onKeyDown={ignoreHeldEnter} onSubmit={submit} className="space-y-4">
        <Choices label={t("adjustment_kind")} value={sign} onChange={setSign}
          options={(["add", "subtract"] as const).map((id) => ({ id, label: t(`adjustment_${id}`) }))} />
        <Field ref={amountRef} label={t("adjustment_amount")} sign="$" inputMode="decimal" autoComplete="off" placeholder="0.00"
          value={text} readOnly={busy} onChange={(e) => setText(e.target.value)} />
        <Field label={t("adjustment_reason")} maxLength={REASON_MAX} value={reason} readOnly={busy} onChange={(e) => setReason(e.target.value)} />
        <p className="text-[13px] text-mute-600">{t("adjustment_reason_hint")}</p>
        <p className="text-[15px] text-ink [overflow-wrap:anywhere]">{t(`adjustment_${sign}_about`, { home: homeName, month })}</p>
      </form>
    </Modal>
  );
}
