"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Choices from "@/components/admin/ui/Choices";
import Field from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import { readAmount } from "@/components/admin/ui/money";

type Props = { accountId: string; onClose: () => void; onDone: () => void };

export default function EntryModal({ accountId, onClose, onDone }: Props) {
  const t = useTranslations("admin_accounts");
  const [kind, setKind] = useState<"credit" | "adjustment">("credit");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  // State arrives a beat late: Enter twice in the same instant would record two entries.
  const inFlight = useRef(false);
  const cents = readAmount(text);
  // Both kinds are positive amounts (an adjustment is an extra charge; discounts are credits).
  const valid = cents !== null && cents > 0 && note.trim().length > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current || !valid) return;
    inFlight.current = true;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/admin/accounts/${accountId}/entries`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, amountCents: cents, note: note.trim() }),
      });
      if (!res.ok) { setError(t("error_generic")); return; }
      onDone();
    } catch {
      // No answer is not a «no»: it may have been recorded.
      setError(t("entry_no_answer"));
    } finally { inFlight.current = false; setBusy(false); }
  }

  return (
    <Modal title={t("credit_or_adjustment")} closeLabel={t("close")} onClose={onClose} dismissible={!busy} initialFocus={amountRef} footer={
      <div className="flex justify-end gap-2">
        <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
        <AdminButton type="submit" form="account-entry" variant="primary" disabled={busy || !valid}>{t("save")}</AdminButton>
      </div>
    }>
      <form id="account-entry" onKeyDown={ignoreHeldEnter} onSubmit={(e) => void submit(e)} className="space-y-4">
        <div>
          <Choices label={t("credit_or_adjustment")} value={kind} onChange={setKind}
            options={(["credit", "adjustment"] as const).map((k) => ({ id: k, label: t(`entry_${k}`) }))} />
          <p className="mt-2 text-[15px] text-mute-600">{t(kind === "credit" ? "entry_hint_credit" : "entry_hint_adjustment")}</p>
        </div>
        <Field ref={amountRef} label={t("pay_amount")} sign="$" inputMode="decimal" autoComplete="off" placeholder="0.00" value={text} readOnly={busy} onChange={(e) => setText(e.target.value)} />
        <Field label={t("pay_note")} value={note} onChange={(e) => setNote(e.target.value)} />
        {error && <Notice>{error}</Notice>}
      </form>
    </Modal>
  );
}
