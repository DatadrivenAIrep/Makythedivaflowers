"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";

type Props = { name: string; busy: boolean; failed: boolean; onClose: () => void; onConfirm: (reason: string) => void };

export default function MarkLost({ name, busy, failed, onClose, onConfirm }: Props) {
  const t = useTranslations("admin_pipeline");
  const [reason, setReason] = useState("");
  const field = useRef<HTMLInputElement>(null);
  return (
    <Modal title={t("lost_title", { name })} closeLabel={t("close")} onClose={onClose} dismissible={!busy} initialFocus={field} footer={
      <div className="flex justify-end gap-2">
        <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
        <AdminButton type="submit" form="mark-lost" variant="primary" disabled={busy}>{t("mark_lost")}</AdminButton>
      </div>
    }>
      <form id="mark-lost" onKeyDown={ignoreHeldEnter} onSubmit={(e) => { e.preventDefault(); onConfirm(reason.trim()); }} className="space-y-4">
        <p className="text-[15px] text-mute-600">{t("lost_hint")}</p>
        <Field ref={field} label={t("lost_reason_prompt")} maxLength={200} value={reason} readOnly={busy} onChange={(e) => setReason(e.target.value)} />
        {failed && <Notice>{t("save_failed")}</Notice>}
      </form>
    </Modal>
  );
}
