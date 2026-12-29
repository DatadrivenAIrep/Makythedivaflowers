"use client";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Modal from "@/components/admin/ui/Modal";

/** Something that was asked for and waits for a second press. */
export type Ask = {
  title: string;
  confirm: string;
  body: React.ReactNode;
  run: () => Promise<unknown>;
  danger?: boolean;
};

export default function ConfirmDialog({ ask, busy, onClose }: { ask: Ask; busy: boolean; onClose: () => void }) {
  const t = useTranslations("admin_funeral_homes");
  return (
    <Modal title={ask.title} closeLabel={t("close")} onClose={onClose} dismissible={!busy} footer={
      <div className="flex flex-wrap justify-end gap-2">
        <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
        {/* It closes after one try: what came of it shows where it was asked. */}
        <AdminButton variant={ask.danger ? "dangerSolid" : "primary"} disabled={busy} onClick={() => void ask.run()}>{ask.confirm}</AdminButton>
      </div>
    }>
      <div className="space-y-2 text-[15px] text-ink [overflow-wrap:anywhere]">{ask.body}</div>
    </Modal>
  );
}
