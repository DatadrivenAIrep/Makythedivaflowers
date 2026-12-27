"use client";
import { useTranslations } from "next-intl";
import { HandCoins, PauseCircle, PlayCircle, PlusMinus, Receipt, XCircle } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { TONE_TEXT } from "@/components/admin/ui/status-tones";
import { localYmd } from "@/lib/format-datetime";
import { isExemptionValid } from "@/lib/tax-exempt";
import type { AccountStatus, HouseAccount } from "@/types/house-account";
import AccountStatusBadge from "./AccountStatusBadge";
import Result, { type Outcome } from "@/components/admin/ui/Result";

type Props = {
  account: HouseAccount;
  balanceCents: number;
  overdue: boolean;
  busy: boolean;
  outcome: Outcome | null;
  onPay: () => void;
  onEntry: () => void;
  onIssue: () => void;
  onStatus: (status: AccountStatus) => void;
};

export default function AccountHeader({ account, balanceCents, overdue, busy, outcome, onPay, onEntry, onIssue, onStatus }: Props) {
  const t = useTranslations("admin_accounts");
  const tx = useTranslations("admin_tax_exempt");
  const credit = balanceCents < 0;
  const tone = credit ? TONE_TEXT.good : balanceCents === 0 ? "text-ink" : overdue ? TONE_TEXT.urgent : TONE_TEXT.attention;
  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0 flex-[1_1_320px]">
          <h1 className="font-display text-[32px] leading-[1.05] tracking-[-0.02em] text-ink [overflow-wrap:anywhere] sm:text-[40px]">{account.name}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <AccountStatusBadge status={account.status} />
            {overdue && <StatusTag tone="urgent">{t("overdue")}</StatusTag>}
            {isExemptionValid(account.taxExemption, localYmd()) && <StatusTag tone="good">{tx("badge")}</StatusTag>}
          </div>
        </div>
        <div>
          <p className="text-[13px] text-mute-600">{t(credit ? "credit_balance" : "balance")}</p>
          <p className={`font-display text-[32px] leading-tight ${tone}`}>{money(Math.abs(balanceCents))}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-admin-line pt-4">
        <AdminButton variant="primary" icon={HandCoins} disabled={busy} onClick={onPay}>{t("record_payment")}</AdminButton>
        <AdminButton icon={PlusMinus} disabled={busy} onClick={onEntry}>{t("credit_or_adjustment")}</AdminButton>
        <AdminButton icon={Receipt} disabled={busy || account.status !== "active"} onClick={onIssue}>{t("issue_now")}</AdminButton>
        {account.status === "active" && <AdminButton icon={PauseCircle} disabled={busy} onClick={() => onStatus("paused")}>{t("pause")}</AdminButton>}
        {account.status === "paused" && <AdminButton icon={PlayCircle} disabled={busy} onClick={() => onStatus("active")}>{t("resume")}</AdminButton>}
        {/* Apart from «Pausar»: one can be undone and the other can't. */}
        {account.status !== "closed" && <AdminButton variant="danger" icon={XCircle} disabled={busy} className="sm:ml-auto" onClick={() => onStatus("closed")}>{t("close_account")}</AdminButton>}
      </div>
      <Result outcome={outcome} />
    </Card>
  );
}
