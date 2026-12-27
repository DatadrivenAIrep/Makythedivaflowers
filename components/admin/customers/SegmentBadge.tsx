"use client";
import { useTranslations } from "next-intl";
import StatusTag from "@/components/admin/ui/StatusTag";
import { SEGMENT_TONE } from "@/components/admin/ui/status-tones";
import type { Segment } from "@/lib/customer-metrics";

export default function SegmentBadge({ segment }: { segment: Segment }) {
  const t = useTranslations("admin_customers");
  return <StatusTag tone={SEGMENT_TONE[segment]}>{t(`badge_${segment}`)}</StatusTag>;
}
