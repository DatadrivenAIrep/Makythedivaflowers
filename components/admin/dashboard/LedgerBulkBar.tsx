"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { resolveLine } from "./product-lookup";
import {
  bulkRequest,
  ordersCsv,
  planBulk,
  type BulkAction,
  type BulkPayMethod,
  type BulkStatus,
  type SkipReason,
} from "@/lib/ledger-bulk";
import type { Order } from "@/types/order";

const STATUSES: BulkStatus[] = ["preparing", "out-for-delivery", "delivered"];
const METHODS: BulkPayMethod[] = ["cash", "zelle", "card-terminal", "ach"];
// Customers get a text when an order goes out or arrives, same as one by one.
const TEXTS_CUSTOMER: BulkStatus[] = ["out-for-delivery", "delivered"];

const label = (o: Order) => `#${o.orderNumber ?? o.id.slice(-6)}`;

/** Black bar that stays in sight over the Libro de órdenes while orders are selected. */
export default function LedgerBulkBar({
  selected,
  locale,
  onDone,
  onClear,
}: {
  selected: Order[];
  locale: "en" | "es";
  onDone: () => void;
  onClear: () => void;
}) {
  const t = useTranslations("admin_ledger");
  const to = useTranslations("admin_orders");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const reasonText = (r: SkipReason) => t(`bulk_skip.${r}`);
  const skippedLine = (skipped: { order: Order; reason: SkipReason }[]) =>
    skipped.length === 0
      ? ""
      : "\n\n" + t("bulk_skipped", {
          count: skipped.length,
          list: skipped.slice(0, 6).map((s) => `${label(s.order)} (${reasonText(s.reason)})`).join(", ") +
            (skipped.length > 6 ? "…" : ""),
        });

  async function run(action: BulkAction) {
    const plan = planBulk(selected, action);
    if (plan.run.length === 0) {
      window.alert(t("bulk_nothing") + skippedLine(plan.skipped));
      return;
    }
    const question =
      action.kind === "status"
        ? t("bulk_confirm_status", { count: plan.run.length, status: to(`fulfillment_status.${action.status}`) }) +
          (TEXTS_CUSTOMER.includes(action.status) ? "\n" + t("bulk_confirm_sms") : "")
        : action.kind === "paid"
          ? t("bulk_confirm_paid", { count: plan.run.length, method: t(`bulk_method.${action.method}`) })
          : t("bulk_confirm_print", { count: plan.run.length });
    if (!window.confirm(question + skippedLine(plan.skipped))) return;

    setBusy(true);
    setResult(null);
    const failed: string[] = [];
    // One at a time, through the same endpoint the order drawer uses.
    for (const o of plan.run) {
      const { url, init } = bulkRequest(action, o.id);
      try {
        const res = await fetch(url, init);
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          failed.push(`${label(o)} (${body.error ?? res.status})`);
        }
      } catch {
        failed.push(`${label(o)} (${t("bulk_network")})`);
      }
    }
    setBusy(false);
    const done = plan.run.length - failed.length;
    setResult(
      t("bulk_result", { done }) +
        (failed.length ? ` · ${t("bulk_failed", { count: failed.length, list: failed.join(", ") })}` : "") +
        (plan.skipped.length ? ` · ${t("bulk_result_skipped", { count: plan.skipped.length })}` : ""),
    );
    onDone();
  }

  function exportCsv() {
    const csv = ordersCsv(selected, locale, (line) => {
      const r = resolveLine(line);
      return r.variantLabel ? `${r.name} (${r.variantLabel})` : r.name;
    });
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${locale === "es" ? "ordenes" : "orders"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // White outline on black. Phones get 16 px, or iOS zooms in when a list is touched.
  const control =
    "min-h-11 shrink-0 whitespace-nowrap rounded-full border border-white/40 bg-ink px-4 text-base font-medium text-white transition-colors hover:border-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-sm";
  // Windows paints the open list with the control's own colors unless each choice has its own.
  const option = "bg-white text-ink";

  return (
    <div role="region" aria-label={t("bulk_region")}
      className="sticky bottom-3 z-[4] mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-admin-card bg-ink px-3 py-2.5 text-white shadow-[0_16px_44px_-12px_rgb(14_13_12/0.45)] sm:px-4">
      <span className="text-[15px] font-bold">{t("bulk_selected", { count: selected.length })}</span>
      <div className="order-1 flex w-full gap-2 overflow-x-auto p-0.5 [scrollbar-width:none] lg:order-none lg:w-auto [&::-webkit-scrollbar]:hidden">
        <select
          aria-label={t("bulk_status")}
          className={control}
          disabled={busy}
          value=""
          onChange={(e) => void run({ kind: "status", status: e.target.value as BulkStatus })}
        >
          <option value="" disabled className={option}>{t("bulk_status")}</option>
          {STATUSES.map((s) => <option key={s} value={s} className={option}>{to(`fulfillment_status.${s}`)}</option>)}
        </select>
        <select
          aria-label={t("bulk_paid")}
          className={control}
          disabled={busy}
          value=""
          onChange={(e) => void run({ kind: "paid", method: e.target.value as BulkPayMethod })}
        >
          <option value="" disabled className={option}>{t("bulk_paid")}</option>
          {METHODS.map((m) => <option key={m} value={m} className={option}>{t(`bulk_method.${m}`)}</option>)}
        </select>
        <button type="button" className={control} disabled={busy} onClick={() => void run({ kind: "print" })}>{t("bulk_print")}</button>
        <button type="button" className={control} disabled={busy} onClick={exportCsv}>{t("bulk_export")}</button>
      </div>
      <button type="button" onClick={onClear} disabled={busy}
        className="ml-auto min-h-11 px-1 text-sm underline underline-offset-2 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-white">
        {t("bulk_clear")}
      </button>
      {(busy || result) && (
        <p role="status" className="order-2 w-full text-[13px] text-white/90 [overflow-wrap:anywhere]">
          {busy ? t("bulk_working") : result}
        </p>
      )}
    </div>
  );
}
