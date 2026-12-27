"use client";
import { useTranslations } from "next-intl";
import Choices from "@/components/admin/ui/Choices";

export type MessageLocale = "en" | "es";

// Language names stay in their own language, so they read right from either UI.
export const LANGUAGE_CHIPS: { id: MessageLocale; label: string }[] = [
  { id: "en", label: "English" },
  { id: "es", label: "Español" },
];

type Props = { value: MessageLocale; onChange: (v: MessageLocale) => void };

/** Which language the automatic texts and emails go out in for this customer. */
export default function LanguagePicker({ value, onChange }: Props) {
  const t = useTranslations("admin_intake");
  return (
    <Choices as="radio" look="segmented" showLabel label={t("language_label")} options={LANGUAGE_CHIPS} value={value} onChange={onChange} />
  );
}
