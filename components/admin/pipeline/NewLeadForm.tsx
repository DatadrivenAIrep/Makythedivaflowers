"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { Select } from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import type { InquiryType } from "@/lib/pipeline";
import type { Inquiry } from "@/lib/inquiry-storage-db";

type Props = { onClose: () => void; onCreated: (inquiry: Inquiry) => void };

export default function NewLeadForm({ onClose, onCreated }: Props) {
  const t = useTranslations("admin_pipeline");
  const [type, setType] = useState<InquiryType>("wedding");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [budgetBand, setBudgetBand] = useState("open");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // State arrives a beat late: Enter twice in the same instant would create two leads.
  const inFlight = useRef(false);

  // What the server asks for.
  const digits = phone.replace(/\D/g, "").length;
  const wrong = {
    name: name.trim().length < 2 ? t("error_name") : undefined,
    email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : t("error_email"),
    phone: digits < 10 || digits > 15 ? t("error_phone") : undefined,
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    setError(null);
    if (wrong.name || wrong.email || wrong.phone) { setChecked(true); return; }
    inFlight.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, contact: { name, email, phone }, budgetBand }),
      });
      if (!res.ok) { setError(t("create_failed")); return; }
      onCreated(((await res.json()) as { inquiry: Inquiry }).inquiry);
    } catch {
      setError(t("create_unknown"));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal title={t("new_lead")} closeLabel={t("close")} onClose={onClose} dismissible={!busy} initialFocus={nameRef} footer={
      <div className="flex justify-end gap-2">
        <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
        <AdminButton type="submit" form="new-lead" variant="primary" disabled={busy}>{busy ? t("saving") : t("create")}</AdminButton>
      </div>
    }>
      <form id="new-lead" noValidate onKeyDown={ignoreHeldEnter} onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field ref={nameRef} label={t("form_name")} autoComplete="off" maxLength={80} value={name} readOnly={busy} error={checked ? wrong.name : undefined} onChange={(e) => setName(e.target.value)} />
        <Field label={t("form_email")} type="email" autoComplete="off" value={email} readOnly={busy} error={checked ? wrong.email : undefined} onChange={(e) => setEmail(e.target.value)} />
        <Field label={t("form_phone")} type="tel" autoComplete="off" value={phone} readOnly={busy} error={checked ? wrong.phone : undefined} onChange={(e) => setPhone(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <Select label={t("form_type")} value={type} disabled={busy} onChange={(e) => setType(e.target.value as InquiryType)}>
            <option value="wedding">{t("type_wedding")}</option>
            <option value="event">{t("type_event")}</option>
          </Select>
          <Select label={t("form_budget")} value={budgetBand} disabled={busy} onChange={(e) => setBudgetBand(e.target.value)}>
            {["open", "5-10k", "10-25k", "25k+"].map((b) => <option key={b} value={b}>{t(`band_${b}`)}</option>)}
          </Select>
        </div>
        {error && <Notice>{error}</Notice>}
      </form>
    </Modal>
  );
}
