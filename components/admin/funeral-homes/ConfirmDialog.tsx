"use client";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Modal from "@/components/admin/ui/Modal";
import StaleNotice from "./StaleNotice";

/** Something that was asked for and waits for a second press. */
export type Ask = {
  title: string;
  confirm: string;
  /** For when «Cancel» could be read as the action itself. */
  dismiss?: string;
  body: React.ReactNode;
  run: () => Promise<unknown>;
  danger?: boolean;
};

type Props = { ask: Ask; busy: boolean; stale?: boolean; onReload?: () => void; onClose: () => void };

export default function ConfirmDialog({ ask, busy, stale = false, onReload, onClose }: Props) {
  const t = useTranslations("admin_funeral_homes");
  return (
    <Modal title={ask.title} closeLabel={t("close")} onClose={onClose} dismissible={!busy} footer={
      <div className="flex flex-wrap justify-end gap-2">
        {stale && onReload && <StaleNotice onReload={onReload} />}
        <AdminButton disabled={busy} onClick={onClose}>{ask.dismiss ?? t("cancel")}</AdminButton>
        {/* It closes after one try: what came of it shows where it was asked. */}
        <AdminButton variant={ask.danger ? "dangerSolid" : "primary"} disabled={busy || stale} onClick={() => void ask.run()}>{ask.confirm}</AdminButton>
      </div>
    }>
      <div className="space-y-2 text-[15px] text-ink [overflow-wrap:anywhere]">{ask.body}</div>
    </Modal>
  );
}
