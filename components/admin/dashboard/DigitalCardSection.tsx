"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, QrCode, Sparkle } from "@phosphor-icons/react/dist/ssr";
import Card from "@/components/admin/ui/Card";
import { FIELD } from "@/components/admin/ui/Field";
import StatusTag from "@/components/admin/ui/StatusTag";
import AdminButton from "./AdminButton";
import type { DigitalCardView } from "@/types/digital-card";

/** `paid`: the customer bought the digital card with the order (lib/digital-card-offer.ts). */
type Props = { orderId: string; initial: DigitalCardView | null; paid?: boolean };

export default function DigitalCardSection({ orderId, initial, paid = false }: Props) {
  const t = useTranslations("admin_orders");
  const [card, setCard] = useState<DigitalCardView | null>(initial);
  const [url, setUrl] = useState(initial?.targetUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const endpoint = `/api/admin/orders/${orderId}/digital-card`;

  async function activate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      if (!res.ok) { setError(t("digital_card_error")); return; }
      setCard((await res.json()) as DigitalCardView);
    } catch {
      setError(t("digital_card_error"));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const trimmed = url.trim();
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targetUrl: trimmed === "" ? null : trimmed }),
      });
      if (res.status === 400) { setError(t("digital_card_invalid_url")); return; }
      if (!res.ok) { setError(t("digital_card_error")); return; }
      const next = (await res.json()) as DigitalCardView;
      setCard(next);
      setUrl(next.targetUrl ?? "");
    } catch {
      setError(t("digital_card_error"));
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!card) return;
    try {
      if (!navigator.clipboard) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(card.shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(t("digital_card_error"));
    }
  }

  const inputId = `digital-card-url-${orderId}`;

  return (
    <Card className="space-y-2 text-[15px] text-ink">
      <h3 className="font-display text-lg font-medium leading-tight">{t("digital_card_title")}</h3>
      {paid && (
        <div className="rounded-xl bg-admin-brand px-3 py-2 text-sm text-admin-brand-ink">
          {t("digital_card_paid")}
        </div>
      )}
      {!card ? (
        <div className="space-y-2">
          <AdminButton variant="secondary" icon={Sparkle} disabled={busy} onClick={activate}>
            {t("digital_card_activate")}
          </AdminButton>
          {error && <div role="alert" className="text-sm font-medium text-admin-urgent-ink">{error}</div>}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <StatusTag tone={card.targetUrl ? "good" : "neutral"}>
              {card.targetUrl ? t("digital_card_ready") : t("digital_card_preparing")}
            </StatusTag>
            <a href={card.shortUrl} target="_blank" rel="noreferrer" className="min-w-0 truncate py-2.5 underline decoration-ink/30 underline-offset-2">
              {card.shortUrl}
            </a>
            <button
              type="button"
              onClick={copy}
              aria-label={t("digital_card_copy")}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-mute-600 hover:bg-mute-100/60"
            >
              <Copy size={18} aria-hidden />
            </button>
            {copied && <span role="status" className="text-[13px] text-mute-600">{t("digital_card_copied")}</span>}
          </div>
          <label htmlFor={inputId} className="block text-[13px] font-medium text-mute-600">{t("digital_card_url_label")}</label>
          <div className="flex gap-2">
            <input
              id={inputId}
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://tarjetas.makythedivaflowers.com/i/…"
              className={FIELD}
            />
            <AdminButton variant="primary" disabled={busy} onClick={save}>{t("digital_card_save")}</AdminButton>
          </div>
          {error && <div role="alert" className="text-sm font-medium text-admin-urgent-ink">{error}</div>}
          <AdminButton variant="secondary" icon={QrCode} href={`${endpoint}/qr`} download>
            {t("digital_card_download_qr")}
          </AdminButton>
          <p className="text-[13px] text-mute-500">{t("digital_card_reprint_hint")}</p>
        </div>
      )}
    </Card>
  );
}
