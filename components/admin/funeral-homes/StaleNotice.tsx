"use client";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Notice from "@/components/admin/ui/Notice";

/** Inside a window, over out-of-date data: why it will not send, and the way out. */
export default function StaleNotice({ onReload }: { onReload: () => void }) {
  const t = useTranslations("admin_funeral_homes");
  return (
    <div className="w-full">
      <Notice action={<AdminButton onClick={onReload}>{t("retry")}</AdminButton>}>{t("list_stale")}</Notice>
    </div>
  );
}
