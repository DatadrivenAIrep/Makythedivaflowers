"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Field from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { CardReview, CardScanPreview, CardScanReport } from "@/lib/card-dates-scan";
import { formatMonthDay } from "@/lib/customer-dates";

type Props = { initialPreview: CardScanPreview; initialReviews: CardReview[]; locale?: string };

/** Reads the card messages of past orders and lets staff settle the unclear ones. Sends nothing. */
export default function CardDatesPanel({ initialPreview, initialReviews, locale = "es" }: Props) {
  const t = useTranslations("card_dates");
  const [preview, setPreview] = useState(initialPreview);
  const [reviews, setReviews] = useState(initialReviews);
  const [report, setReport] = useState<CardScanReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});

  async function run() {
    setBusy(true);
    setError(false);
    try {
      const res = await fetch("/api/admin/occasions/card-dates", { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { report: CardScanReport; preview: CardScanPreview; reviews: CardReview[] };
      setReport(body.report);
      setPreview(body.preview);
      setReviews(body.reviews);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function resolve(r: CardReview, action: "birthday" | "anniversary" | "dismiss") {
    setBusy(true);
    setError(false);
    setNote(null);
    try {
      const name = names[r.orderId]?.trim();
      const res = await fetch("/api/admin/occasions/card-dates/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: r.orderId, action, ...(name ? { name } : {}) }),
      });
      if (res.status === 404) {
        // Already settled somewhere else: drop it and say so.
        setReviews((list) => list.filter((x) => x.orderId !== r.orderId));
        setNote(t("already_resolved"));
        return;
      }
      if (res.status === 400 && action !== "dismiss") {
        setNote(t("name_required"));
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { reviews: CardReview[] | null };
      // A null list means the date was settled but the list could not be re-read.
      setReviews((list) => body.reviews ?? list.filter((x) => x.orderId !== r.orderId));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={t("title")} className="mx-auto max-w-4xl pt-8">
      <SectionTitle large title={t("title")} />
      <div className="mt-3">
        <Card>
          <div className="flex flex-wrap items-center gap-3 text-[15px]">
            <div className="min-w-0 flex-[1_1_300px] space-y-1">
              {preview.pendingOrders > 0 ? (
                <p className="text-ink">
                  {t("pending", { orders: preview.pendingOrders, saved: preview.wouldSave, review: preview.wouldReview })}
                </p>
              ) : (
                <p className="text-mute-600">{t("nothing")}</p>
              )}
              {preview.unlinkedOrders > 0 && <p className="text-mute-600">{t("unlinked", { count: preview.unlinkedOrders })}</p>}
            </div>
            <AdminButton variant="outline" disabled={busy || preview.pendingOrders === 0} onClick={() => void run()}>{t("run")}</AdminButton>
          </div>
          {report && (
            <div className="mt-3 rounded-xl bg-admin-good px-4 py-3 text-[15px] text-admin-good-ink" role="status">
              <p>{t("done", { saved: report.saved, review: report.review })}</p>
              {report.failed > 0 && <p>{t("failed", { count: report.failed })}</p>}
            </div>
          )}
          {error && <div className="mt-3"><Notice>{t("error")}</Notice></div>}
          {note && <p className="mt-3 rounded-xl bg-admin-attention px-4 py-3 text-[15px] text-admin-attention-ink" role="status">{note}</p>}

          {reviews.length > 0 && (
            <div className="mt-4 border-t border-admin-line pt-4">
              <h3 className="text-[15px] font-bold text-ink">{t("review_title", { count: reviews.length })}</h3>
              <ul className="divide-y divide-admin-line">
                {reviews.map((r) => {
                  const typed = (names[r.orderId] ?? "").trim();
                  const blocked = busy || (r.needsName && typed === "");
                  return (
                    <li key={r.orderId} className="py-4 last:pb-0">
                      <p className="text-[15px] font-medium text-ink [overflow-wrap:anywhere]">
                        {r.customerName} · {r.recipientName}
                        {r.orderNumber !== undefined ? ` · #${r.orderNumber}` : ""} · {formatMonthDay(r.month, r.day, locale)}
                        {r.relationship ? ` · ${t(`relationship.${r.relationship}`)}` : ""}
                      </p>
                      <p className="my-2 whitespace-pre-line font-display text-lg italic text-ink [overflow-wrap:anywhere]">{r.cardMessage}</p>
                      {r.needsName && (
                        <Field label={t("name_placeholder")} value={names[r.orderId] ?? ""} maxLength={40}
                          onChange={(e) => setNames((n) => ({ ...n, [r.orderId]: e.target.value }))} className="mb-3 max-w-sm" />
                      )}
                      <div className="flex flex-wrap gap-2">
                        <AdminButton disabled={blocked} onClick={() => void resolve(r, "birthday")}>{t("birthday")}</AdminButton>
                        <AdminButton disabled={blocked} onClick={() => void resolve(r, "anniversary")}>{t("anniversary")}</AdminButton>
                        <AdminButton variant="ghost" disabled={busy} onClick={() => void resolve(r, "dismiss")}>{t("dismiss")}</AdminButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
