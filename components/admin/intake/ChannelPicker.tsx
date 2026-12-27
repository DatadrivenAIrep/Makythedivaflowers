"use client";
import { useTranslations } from "next-intl";
import Choices from "@/components/admin/ui/Choices";
import type { MessagingChannel } from "@/types/order";

type Props = {
  value: MessagingChannel;
  onChange: (v: MessagingChannel) => void;
  emailAvailable: boolean;
};

export default function ChannelPicker({ value, onChange, emailAvailable }: Props) {
  const t = useTranslations("admin_intake");
  return (
    <Choices look="segmented" showLabel label={t("channel_pref_label")} value={value} onChange={onChange}
      options={[
        { id: "sms", label: t("channel_pref_sms") },
        { id: "whatsapp", label: t("channel_pref_whatsapp") },
        { id: "email", label: t("channel_pref_email"), disabled: !emailAvailable, hint: t("channel_pref_email_disabled_hint") },
        { id: "none", label: t("channel_pref_none") },
      ]} />
  );
}
