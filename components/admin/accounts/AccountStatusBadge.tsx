"use client";
import { useTranslations } from "next-intl";
import StatusTag from "@/components/admin/ui/StatusTag";
import { ACCOUNT_TONE } from "@/components/admin/ui/status-tones";
import type { AccountStatus } from "@/types/house-account";

export default function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const t = useTranslations("admin_accounts");
  return <StatusTag tone={ACCOUNT_TONE[status]}>{t(`status_${status}`)}</StatusTag>;
}
