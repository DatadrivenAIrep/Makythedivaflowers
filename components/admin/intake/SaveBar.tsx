"use client";
import { useTranslations } from "next-intl";
import { Check, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";

type Props = {
  /** The order's total as it stands; null while there is nothing to charge. */
  total: string | null;
  /** The delivery fee is still to be added to that total. */
  plusDelivery: boolean;
  saving: boolean;
  canSave: boolean;
  savingDraft: boolean;
  canSaveDraft: boolean;
  draftState: "idle" | "saved" | "error";
  error: string | null;
  onDiscard: () => void;
  onSaveDraft: () => void;
  onSave: () => void;
};

/** Always in sight while the order is taken; on a screen too short for it, it goes at the end of the form. */
export default function SaveBar({
  total, plusDelivery, saving, canSave, savingDraft, canSaveDraft, draftState, error, onDiscard, onSaveDraft, onSave,
}: Props) {
  const t = useTranslations("admin_intake");
  const action = t("action_save");
  const label = total === null ? action : plusDelivery ? t("action_save_plus_delivery", { action, amount: total }) : `${action} · ${total}`;
  return (
    <div data-testid="save-bar" className="sticky bottom-0 z-10 border-t border-admin-line bg-white pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 short:static">
      <div className="mx-auto max-w-[1216px] px-4 sm:px-8">
        {error && (
          <p role="alert" className="mb-2.5 flex items-start gap-2 rounded-xl bg-admin-urgent px-3 py-2.5 text-[15px] leading-snug text-admin-urgent-ink">
            <WarningCircle size={20} weight="fill" aria-hidden className="shrink-0" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{error}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3">
          {/* Its own side padding hangs outside, so the draft notice still fits beside it on a phone. */}
          <div className="mr-auto"><AdminButton type="button" variant="ghost" onClick={onDiscard} className="-mx-4">{t("action_discard")}</AdminButton></div>
          <span role="status" className={`text-[13px] ${draftState === "error" ? "text-admin-urgent-ink" : "text-mute-600"}`}>
            {draftState === "saved" && t("draft_saved")}
            {draftState === "error" && t("draft_save_failed")}
          </span>
          <AdminButton type="button" onClick={onSaveDraft} disabled={savingDraft || !canSaveDraft}>
            {savingDraft ? t("action_saving_draft") : t("action_save_draft")}
          </AdminButton>
          <AdminButton type="button" variant="primary" icon={Check} onClick={onSave} disabled={!canSave || saving} className="min-h-12 w-full sm:w-auto">
            {saving ? t("action_saving") : label}
          </AdminButton>
        </div>
      </div>
    </div>
  );
}
