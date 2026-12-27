"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Choices from "@/components/admin/ui/Choices";
import Field from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import { money, readAmount } from "@/components/admin/ui/money";

type Method = "cash" | "zelle" | "ach" | "check" | "card-terminal";
const METHODS: { id: Method; key: string }[] = [
  { id: "cash", key: "method_cash" }, { id: "zelle", key: "method_zelle" }, { id: "ach", key: "method_ach" },
  { id: "check", key: "method_check" }, { id: "card-terminal", key: "method_card_terminal" },
];
type Props = { accountId: string; onClose: () => void; onDone: () => void };

export default function PaymentModal({ accountId, onClose, onDone }: Props) {
  const t = useTranslations("admin_accounts");
  const [text, setText] = useState("");
  const [method, setMethod] = useState<Method>("zelle");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  // State arrives a beat late: Enter twice in the same instant would record two payments.
  const inFlight = useRef(false);
  const cents = readAmount(text);
  const valid = cents !== null && cents > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current || !valid) return;
    inFlight.current = true;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/admin/accounts/${accountId}/payments`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ amountCents: cents, method, note: note.trim() || undefined }),
      });
      if (!res.ok) { setError(t("error_generic")); return; }
      onDone();
    } catch {
      // No answer is not a «no»: it may have been recorded.
      setError(t("pay_no_answer"));
    } finally { inFlight.current = false; setBusy(false); }
  }

  return (
    <Modal title={t("record_payment")} closeLabel={t("close")} onClose={onClose} dismissible={!busy} initialFocus={amountRef} footer={
      <div className="flex justify-end gap-2">
        <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
        <AdminButton type="submit" form="account-payment" variant="primary" disabled={busy || !valid}>
          {valid ? t("pay_submit", { amount: money(cents) }) : t("record_payment")}
        </AdminButton>
      </div>
    }>
      <form id="account-payment" onKeyDown={ignoreHeldEnter} onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field ref={amountRef} label={t("pay_amount")} sign="$" inputMode="decimal" autoComplete="off" placeholder="0.00" value={text} readOnly={busy} onChange={(e) => setText(e.target.value)} />
        <Choices showLabel label={t("pay_method")} value={method} onChange={setMethod} options={METHODS.map((m) => ({ id: m.id, label: t(m.key) }))} />
        <Field label={t("pay_note")} value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <Notice>{error}</Notice>}
      </form>
    </Modal>
  );
}
