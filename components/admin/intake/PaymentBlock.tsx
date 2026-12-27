"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { PaymentMethod } from "@/types/order";
import Choices from "@/components/admin/ui/Choices";
import Field, { LABEL } from "@/components/admin/ui/Field";
import { money } from "@/components/admin/ui/money";
import AccountSearch from "@/components/admin/accounts/AccountSearch";

export type DepositMethod = "cash" | "zelle" | "card-terminal" | "ach";

export type PaymentState =
  | { status: "paid"; method: PaymentMethod }
  | { status: "pending"; deposit?: { amountCents: number; method: DepositMethod } }
  | { status: "account"; accountId: string; accountName: string };

type Props = {
  value: PaymentState;
  onChange: (v: PaymentState) => void;
  /** Order total, for the live "balance due" hint under the deposit field. */
  totalCents?: number;
};

const DEPOSIT_METHODS: DepositMethod[] = ["cash", "zelle", "card-terminal", "ach"];

const METHOD_KEYS: { id: PaymentMethod; key: string }[] = [
  { id: "cash", key: "payment_cash" },
  { id: "zelle", key: "payment_zelle" },
  { id: "card-terminal", key: "payment_card_terminal" },
  { id: "ach", key: "payment_ach" },
  { id: "stripe", key: "payment_stripe" },
];

export default function PaymentBlock({ value, onChange, totalCents }: Props) {
  const t = useTranslations("admin_intake");
  const selectedMethod = value.status === "paid" ? value.method : null;
  const deposit = value.status === "pending" ? value.deposit : undefined;
  // Raw text so "12." or "" can be typed; cents are derived on every change.
  const [depositText, setDepositText] = useState(deposit ? (deposit.amountCents / 100).toFixed(2) : "");
  const [depositMethod, setDepositMethod] = useState<DepositMethod>(deposit?.method ?? "zelle");

  function emitDeposit(text: string, method: DepositMethod) {
    const cents = Math.round(parseFloat(text) * 100);
    onChange(Number.isFinite(cents) && cents > 0
      ? { status: "pending", deposit: { amountCents: cents, method } }
      : { status: "pending" });
  }

  const depositCents = deposit?.amountCents ?? 0;
  const tooBig = totalCents !== undefined && depositCents > 0 && depositCents >= totalCents;
  const option = (key: string, on: boolean, choose: () => void, chosen = "border-ink bg-ink text-white") => (
    <button key={key} type="button" aria-pressed={on} onClick={choose}
      className={`min-h-12 rounded-xl border px-1.5 text-[15px] font-medium leading-tight transition-colors ${on ? chosen : "border-ink/15 bg-white text-ink hover:border-ink"}`}>
      {t(key)}
    </button>
  );
  return (
    <div>
      <div className={LABEL}>{t("payment_label")}</div>
      <div role="group" aria-label={t("payment_label")} className="grid grid-cols-3 gap-2">
        {METHOD_KEYS.map((m) => option(m.key, selectedMethod === m.id, () => onChange({ status: "paid", method: m.id })))}
        {option("payment_pending", value.status === "pending", () => { setDepositText(""); onChange({ status: "pending" }); },
          "border-admin-attention-ink bg-admin-attention font-bold text-admin-attention-ink")}
        {option("payment_account", value.status === "account", () => onChange({ status: "account", accountId: "", accountName: "" }))}
      </div>
      {value.status === "pending" && (
        <div className="mt-3 space-y-3 rounded-xl border border-admin-line bg-admin-soft p-3">
          <Field
            label={t("deposit_label")}
            sign="$"
            inputMode="decimal"
            value={depositText}
            placeholder={t("deposit_amount_placeholder")}
            error={tooBig ? t("deposit_too_big") : undefined}
            onChange={(e) => {
              const v = e.target.value.replace(/[^0-9.]/g, "");
              setDepositText(v);
              emitDeposit(v, depositMethod);
            }}
          />
          <Choices label={t("deposit_method")} value={depositMethod} onChange={(m) => { setDepositMethod(m); emitDeposit(depositText, m); }}
            options={DEPOSIT_METHODS.map((m) => ({ id: m, label: t(METHOD_KEYS.find((k) => k.id === m)!.key) }))} />
          {depositCents > 0 && totalCents !== undefined && !tooBig && (
            <p className="text-[15px] text-ink">{t("deposit_hint", { amount: money(totalCents - depositCents) })}</p>
          )}
        </div>
      )}
      {value.status === "account" && (
        <div className="mt-3 rounded-xl border border-admin-line bg-admin-soft p-3">
          <div className={LABEL}>{t("account_pick")}</div>
          <AccountSearch
            autoFocus
            value={value.accountId ? { id: value.accountId, name: value.accountName } : null}
            onSelect={(a) => onChange({ status: "account", accountId: a?.id ?? "", accountName: a?.name ?? "" })}
          />
        </div>
      )}
    </div>
  );
}
