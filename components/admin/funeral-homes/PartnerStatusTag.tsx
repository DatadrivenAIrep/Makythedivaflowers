"use client";
import { useTranslations } from "next-intl";
import StatusTag from "@/components/admin/ui/StatusTag";
import type { StatusTone } from "@/components/admin/ui/status-tones";
import type { PartnerStatus } from "@/types/funeral-partner";

const TONE: Record<PartnerStatus, StatusTone> = { active: "good", paused: "attention", ended: "neutral", none: "neutral" };

export default function PartnerStatusTag({ status }: { status: PartnerStatus }) {
  const t = useTranslations("admin_funeral_homes");
  return <StatusTag tone={TONE[status]}>{t(`status_${status}`)}</StatusTag>;
}
