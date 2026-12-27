"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import type { BackfillPreview, BackfillReport } from "@/lib/backfill-customers";

type RunResult = BackfillReport & { remaining: number };

type Props = {
  preview: BackfillPreview;
  /** Called after a successful run so the list can reload its totals. */
  onLinked: () => void;
};

/**
 * Shown only while paid orders are still unlinked to a customer. One click (plus a
 * confirm) links them via POST /api/admin/customers/backfill — which sends nothing.
 */
export default function BackfillBanner({ preview, onLinked }: Props) {
  const t = useTranslations("admin_customers");
  const [step, setStep] = useState<"idle" | "confirm" | "running" | "done" | "error">("idle");
  const [result, setResult] = useState<RunResult | null>(null);

  if (preview.pendingOrders <= 0 && step !== "done") return null;

  async function run() {
    setStep("running");
    try {
      const res = await fetch("/api/admin/customers/backfill", { method: "POST" });
      if (!res.ok) throw new Error(String(res.status));
      setResult((await res.json()) as RunResult);
      setStep("done");
      onLinked();
    } catch {
      setStep("error");
    }
  }

  if (step === "done" && result) {
    return (
      <div role="status" className="rounded-admin-card bg-admin-good px-4 py-3 text-[15px] text-admin-good-ink">
        <p>
          {t("backfill_done", {
            orders: result.customersCreated + result.ordersMerged,
            customers: result.customersCreated,
          })}
        </p>
        {result.failures.length > 0 && (
          <p className="mt-1 font-bold text-admin-urgent-ink">{t("backfill_failures", { count: result.failures.length })}</p>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-admin-card bg-admin-attention px-4 py-3 text-[15px] text-admin-attention-ink">
      {step === "confirm" || step === "running" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto min-w-0 flex-[1_1_260px]">
            {t("backfill_confirm", { customers: preview.newCustomers, orders: preview.pendingOrders })}
          </p>
          <AdminButton onClick={() => setStep("idle")} disabled={step === "running"}>{t("backfill_cancel")}</AdminButton>
          <AdminButton variant="primary" onClick={() => void run()} disabled={step === "running"}>
            {step === "running" ? t("backfill_running") : t("backfill_confirm_go")}
          </AdminButton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto min-w-0 flex-[1_1_260px]">{t("backfill_banner", { count: preview.pendingOrders })}</p>
          <AdminButton onClick={() => setStep("confirm")}>{t("backfill_cta")}</AdminButton>
        </div>
      )}
      {step === "error" && <p role="alert" className="mt-2 font-bold text-admin-urgent-ink">{t("backfill_error")}</p>}
    </div>
  );
}
