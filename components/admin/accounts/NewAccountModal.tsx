// components/admin/accounts/NewAccountModal.tsx
"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { Select } from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import TaxExemptFields from "@/components/admin/TaxExemptFields";
import { localYmd } from "@/lib/format-datetime";
import { NO_EXEMPTION, type TaxExemption } from "@/types/tax-exempt";

type Props = { locale: string; onClose: () => void };

export default function NewAccountModal({ locale, onClose }: Props) {
  const t = useTranslations("admin_accounts");
  const router = useRouter();
  const [name, setName] = useState("");
  const [billingName, setBillingName] = useState("");
  const [billingPhone, setBillingPhone] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [lang, setLang] = useState<"en" | "es">(locale === "es" ? "es" : "en");
  const [taxExemption, setTaxExemption] = useState<TaxExemption>(NO_EXEMPTION);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // State arrives a beat late: a second press in the same instant would create two accounts.
  const inFlight = useRef(false);
  const valid = name.trim().length > 0 && !(taxExemption.exempt && !taxExemption.cert?.trim());

  const release = () => { inFlight.current = false; setBusy(false); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current || !valid) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, billingName: billingName || undefined, billingPhone: billingPhone || undefined, billingEmail, locale: lang, taxExemption }),
      });
      if (!res.ok) { setError(t("error_generic")); release(); return; }
      const { account } = (await res.json()) as { account: { id: string } };
      // Not released: until the new page is in, Enter would create the account again.
      router.push(`/${locale}/admin/accounts/${account.id}`);
    } catch {
      setError(t("create_no_answer"));
      release();
    }
  }

  return (
    <Modal title={t("new_account")} closeLabel={t("close")} onClose={onClose} dismissible={!busy} initialFocus={nameRef} footer={
      <div className="flex justify-end gap-2">
        <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
        <AdminButton type="submit" form="new-account" variant="primary" disabled={busy || !valid}>{t("create")}</AdminButton>
      </div>
    }>
      <form id="new-account" onKeyDown={ignoreHeldEnter} onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field ref={nameRef} label={t("form_name")} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label={t("form_billing_name")} value={billingName} onChange={(e) => setBillingName(e.target.value)} />
        <Field label={t("form_billing_phone")} inputMode="tel" value={billingPhone} onChange={(e) => setBillingPhone(e.target.value)} />
        <Field label={t("form_billing_email")} inputMode="email" value={billingEmail} onChange={(e) => setBillingEmail(e.target.value)} />
        <Select label={t("form_locale")} value={lang} onChange={(e) => setLang(e.target.value as "en" | "es")}>
          <option value="es">Español</option><option value="en">English</option>
        </Select>
        <TaxExemptFields value={taxExemption} onChange={setTaxExemption} today={localYmd()} idPrefix="newacct" />
        {error && <Notice>{error}</Notice>}
      </form>
    </Modal>
  );
}
