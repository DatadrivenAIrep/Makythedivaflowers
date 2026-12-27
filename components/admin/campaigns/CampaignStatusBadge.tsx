"use client";
import { useTranslations } from "next-intl";
import StatusTag from "@/components/admin/ui/StatusTag";
import { CAMPAIGN_TONE } from "@/components/admin/ui/status-tones";
import type { CampaignStatus } from "@/lib/campaign-storage";

export default function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const t = useTranslations("admin_campaigns");
  return <StatusTag tone={CAMPAIGN_TONE[status]}>{t(`status_${status}`)}</StatusTag>;
}
