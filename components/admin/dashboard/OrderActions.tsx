"use client";
import { whatsappHref } from "@/lib/format";
import { useState } from "react";
import {
  WhatsappLogo, ArrowsClockwise, Check, CheckCircle, Package, Truck, XCircle, Storefront, Star, HandCoins, Buildings,
} from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import AccountSearch from "@/components/admin/accounts/AccountSearch";
import Choices from "@/components/admin/ui/Choices";
import Field, { FIELD } from "@/components/admin/ui/Field";
import { money } from "@/components/admin/ui/money";
import AdminButton from "./AdminButton";
import type { Order } from "@/types/order";

const DEPOSIT_METHODS = ["cash", "zelle", "card-terminal", "ach"] as const;
export type DepositMethod = (typeof DEPOSIT_METHODS)[number];
export const DEPOSIT_METHOD_LABEL: Record<DepositMethod, string> = {
  cash: "cash", zelle: "zelle", "card-terminal": "card_terminal", ach: "ach",
};

/** What the order still needs: its money, or getting to its recipient. */
export function primaryStep(order: Order): "collect" | "deliver" {
  return order.paymentStatus !== "paid" && !order.houseAccountId ? "collect" : "deliver";
}

type Props = {
  order: Order;
  balanceCents: number;
  /** On a house account that has not billed it yet. */
  canLeaveAccount: boolean;
  busy: boolean;
  onPay: (method: "cash" | "zelle") => void;
  onResendLink: () => void;
  /** These three resolve to the error to show, or null when it went through. */
  onDeposit: (amountCents: number, method: DepositMethod) => Promise<string | null>;
  onMoveToAccount: (accountId: string) => Promise<string | null>;
  onLeaveAccount: () => Promise<string | null>;
  onStatus: (status: "preparing" | "out-for-delivery") => void;
  onDelivered: () => void;
  onRequestReview: () => Promise<{ ok: boolean; text: string }>;
  onCancel: (c: { refund: boolean; reason?: string }) => Promise<void>;
};

const FORM = "scroll-mt-3 space-y-3 rounded-xl p-3 text-sm";

/** The order's footer: everything that can be done with it, with the next step standing out. */
export default function OrderActions(p: Props) {
  const { order, busy } = p;
  const t = useTranslations("admin_orders");
  const [form, setForm] = useState<"deposit" | "account" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [depositText, setDepositText] = useState("");
  const [depositMethod, setDepositMethod] = useState<DepositMethod>("zelle");
  const [cancelReason, setCancelReason] = useState("");
  const [refund, setRefund] = useState(false);
  const [review, setReview] = useState<{ ok: boolean; text: string } | null>(null);

  const step = primaryStep(order);
  const pickup = order.fulfillment.method === "pickup";
  const canceled = order.status === "canceled";
  const open = !canceled && order.status !== "delivered";
  const owes = order.paymentStatus === "pending" && !canceled;
  const depositCents = Math.round(parseFloat(depositText) * 100);

  function show(next: typeof form) { setError(null); setForm(next); }

  async function saveDeposit() {
    if (busy || !(depositCents > 0)) return;
    const problem = await p.onDeposit(depositCents, depositMethod);
    setError(problem);
    if (!problem) { setForm(null); setDepositText(""); }
  }

  const back = <AdminButton disabled={busy} onClick={() => show(null)}>{t("back")}</AdminButton>;
  const problem = error && <p role="alert" className="text-sm font-medium text-admin-urgent-ink">{error}</p>;

  const collecting = (
    <div key="collect" className="flex flex-wrap gap-2 empty:hidden">
      {step === "collect" && (
        <>
          <AdminButton variant="primary" icon={Check} disabled={busy} onClick={() => p.onPay("cash")}>{t("cash")}</AdminButton>
          <AdminButton variant="primary" icon={Check} disabled={busy} onClick={() => p.onPay("zelle")}>{t("zelle")}</AdminButton>
        </>
      )}
      {owes && step === "collect" && form !== "deposit" && (
        <AdminButton icon={HandCoins} disabled={busy} onClick={() => show("deposit")}>{t("record_deposit")}</AdminButton>
      )}
      {step === "collect" && (
        <AdminButton icon={ArrowsClockwise} disabled={busy} onClick={p.onResendLink}>{t("resend_link")}</AdminButton>
      )}
      {owes && step === "collect" && form !== "account" && (
        <AdminButton icon={Buildings} disabled={busy} onClick={() => show("account")}>{t("move_to_account")}</AdminButton>
      )}
      {owes && p.canLeaveAccount && (
        <AdminButton icon={Buildings} disabled={busy} onClick={async () => { setError(null); setError(await p.onLeaveAccount()); }}>{t("remove_from_account")}</AdminButton>
      )}
    </div>
  );

  const delivering = open && (
    <div key="deliver" className="flex flex-wrap gap-2">
      <AdminButton variant={step === "deliver" ? "primary" : "secondary"} icon={CheckCircle} disabled={busy} onClick={p.onDelivered}>
        {pickup ? t("picked_up") : t("delivered")}
      </AdminButton>
      {order.status !== "out-for-delivery" && (
        <AdminButton icon={pickup ? Storefront : Truck} disabled={busy} onClick={() => p.onStatus("out-for-delivery")}>
          {pickup ? t("ready_for_pickup") : t("out_for_delivery")}
        </AdminButton>
      )}
      {order.status === "pending" && (
        <AdminButton icon={Package} disabled={busy} onClick={() => p.onStatus("preparing")}>{t("prepare")}</AdminButton>
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      {/* A form opens above the buttons, so a short footer never hides it below the fold. */}
      {form === "deposit" && (
        <div ref={bringIntoView} className={`${FORM} bg-admin-attention`}>
          <p className="font-bold text-admin-attention-ink">{t("record_deposit")} · {t("balance_due")} {money(p.balanceCents)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-32">
              <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute-500">$</span>
              <input autoFocus inputMode="decimal" value={depositText} placeholder="0.00" aria-label={t("deposit_amount")}
                onChange={(e) => setDepositText(e.target.value.replace(/[^0-9.]/g, ""))}
                onKeyDown={(e) => { if (e.key === "Enter") void saveDeposit(); }}
                className={`${FIELD} pl-7`} />
            </div>
            <Choices label={t("payment_label")} value={depositMethod} onChange={setDepositMethod}
              options={DEPOSIT_METHODS.map((id) => ({ id, label: t(DEPOSIT_METHOD_LABEL[id]) }))} />
          </div>
          {problem}
          <div className="flex flex-wrap gap-2">
            <AdminButton variant="primary" icon={Check} disabled={busy || !(depositCents > 0)} onClick={saveDeposit}>{t("save_deposit")}</AdminButton>
            {back}
          </div>
        </div>
      )}
      {form === "account" && (
        <div ref={bringIntoView} className={`${FORM} bg-admin-brand`}>
          <p className="font-bold text-admin-brand-ink">{t("account_pick")} · {t("balance_due")} {money(p.balanceCents)}</p>
          <AccountSearch autoFocus value={null} onSelect={async (a) => {
            if (!a) return;
            const failed = await p.onMoveToAccount(a.id);
            setError(failed);
            if (!failed) setForm(null);
          }} />
          {problem}
          {back}
        </div>
      )}
      {form === "cancel" && (
        <div ref={bringIntoView} className={`${FORM} bg-admin-urgent text-admin-urgent-ink`}>
          <p className="font-bold">{t("cancel_this_order")}</p>
          <Field label={t("cancel_reason_placeholder")} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          {order.paymentStatus === "paid" && (
            <label className="flex min-h-11 items-center gap-2.5 font-medium">
              <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="size-5 accent-rouge" />
              {t("mark_refunded")}
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <AdminButton variant="dangerSolid" disabled={busy} onClick={async () => {
              await p.onCancel({ refund: order.paymentStatus === "paid" && refund, reason: cancelReason.trim() || undefined });
              setForm(null); setCancelReason(""); setRefund(false);
            }}>{t("confirm_cancel")}</AdminButton>
            {back}
          </div>
        </div>
      )}
      {!form && problem}

      {step === "collect" ? [collecting, delivering] : [delivering, collecting]}
      <div className="flex flex-wrap gap-2">
        <AdminButton icon={WhatsappLogo} href={whatsappHref(order.contact.phone)} target="_blank" rel="noreferrer">{t("whatsapp")}</AdminButton>
        {order.status === "delivered" && (
          <AdminButton icon={Star} disabled={busy} onClick={async () => { setReview(null); setReview(await p.onRequestReview()); }}>{t("request_review")}</AdminButton>
        )}
        {open && form !== "cancel" && (
          <AdminButton variant="danger" icon={XCircle} disabled={busy} className="ml-auto" onClick={() => show("cancel")}>{t("cancel_order")}</AdminButton>
        )}
      </div>
      {review && <p role="status" className={`text-sm ${review.ok ? "text-admin-good-ink" : "text-admin-urgent-ink"}`}>{review.text}</p>}
    </div>
  );
}

function bringIntoView(el: HTMLElement | null) { el?.scrollIntoView?.({ block: "nearest" }); }
