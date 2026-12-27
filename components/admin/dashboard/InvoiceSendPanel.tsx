"use client";
import { useState } from "react";
import { PaperPlaneTilt } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import Field from "@/components/admin/ui/Field";
import AdminButton from "./AdminButton";

type Channel = "sms" | "email" | "both";
type ChannelResult = { status: "sent" | "skipped" | "failed"; error?: string };
type SendResp = { link?: string; sms?: ChannelResult; email?: ChannelResult; error?: string };

const CHANNELS: Channel[] = ["sms", "email", "both"];

type Props = {
  orderId: string;
  defaultPhone: string;
  defaultEmail: string;
  onClose: () => void;
  /** Parent reloads the order so the new rows show in its message list. */
  onSent: () => void;
};

/** "Enviar factura" — text and/or email the invoice to the buyer (editable). */
export default function InvoiceSendPanel({ orderId, defaultPhone, defaultEmail, onClose, onSent }: Props) {
  const t = useTranslations("admin_orders");
  const [channel, setChannel] = useState<Channel>(defaultEmail ? "both" : "sms");
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState(defaultEmail);
  const [busy, setBusy] = useState(false);
  const [resp, setResp] = useState<SendResp | null>(null);

  const needsPhone = channel !== "email";
  const needsEmail = channel !== "sms";
  const canSend = !busy && (!needsPhone || phone.trim() !== "") && (!needsEmail || email.trim() !== "");

  function reason(error: string | undefined): string {
    switch (error) {
      case "opted_out": return t("invoice_send_opted_out");
      case "no_phone": return t("invoice_send_no_phone");
      case "no_email": return t("invoice_send_no_email");
      case "email_not_configured": return t("invoice_send_email_off");
      case "sms_disabled": return t("invoice_send_sms_off");
      default: return error ?? "";
    }
  }

  function line(label: string, r: ChannelResult | undefined) {
    if (!r) return null;
    const ok = r.status === "sent";
    return (
      <p className={ok ? "text-admin-good-ink" : "text-admin-urgent-ink"}>
        {label}: {ok ? t("invoice_send_sent") : `${t("invoice_send_not_sent")} — ${reason(r.error)}`}
      </p>
    );
  }

  async function send() {
    setBusy(true);
    setResp(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/invoice/send`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          channel,
          ...(needsPhone ? { phone: phone.trim() } : {}),
          ...(needsEmail ? { email: email.trim() } : {}),
        }),
      });
      const body = (await res.json().catch(() => ({ error: "send_failed" }))) as SendResp;
      if (res.status === 400) body.error = t("invoice_send_invalid");
      setResp(body);
      if (body.sms?.status === "sent" || body.email?.status === "sent") onSent();
    } catch {
      setResp({ error: t("invoice_send_failed") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-3 text-[15px] text-ink">
      <h3 className="font-display text-lg font-medium leading-tight">{t("invoice_send_title")}</h3>
      <Choices label={t("invoice_send_channel")} value={channel} onChange={setChannel}
        options={CHANNELS.map((id) => ({ id, label: t(`invoice_send_ch_${id}`) }))} />
      <div className="grid gap-3 sm:grid-cols-2">
        {needsPhone && <Field label={t("invoice_send_phone")} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
        {needsEmail && <Field label={t("invoice_send_email")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
      </div>
      {resp && (
        <div role="status" className="space-y-0.5 text-sm">
          {resp.error && <p className="text-admin-urgent-ink">{resp.error}</p>}
          {line("SMS", resp.sms)}
          {line("Email", resp.email)}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <AdminButton variant="primary" icon={PaperPlaneTilt} disabled={!canSend} onClick={send}>
          {busy ? t("invoice_send_sending") : t("invoice_send_submit")}
        </AdminButton>
        <AdminButton variant="secondary" disabled={busy} onClick={onClose}>{t("back")}</AdminButton>
      </div>
    </Card>
  );
}
