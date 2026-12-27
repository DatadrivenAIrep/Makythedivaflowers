"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Phone, PencilSimple, Plus, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import AdminButton, { buttonClass } from "@/components/admin/dashboard/AdminButton";
import { LANGUAGE_CHIPS, type MessageLocale } from "@/components/admin/intake/LanguagePicker";
import Avatar from "@/components/admin/ui/Avatar";
import Card from "@/components/admin/ui/Card";
import ChipEditor from "@/components/admin/ui/ChipEditor";
import Choices from "@/components/admin/ui/Choices";
import Field from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import StatusTag from "@/components/admin/ui/StatusTag";
import { whatsappHref } from "@/lib/format";
import { localYmd } from "@/lib/format-datetime";
import type { CustomerProfileData } from "@/lib/customer-profile";
import { isExemptionValid } from "@/lib/tax-exempt";
import SegmentBadge from "./SegmentBadge";

type Props = {
  locale: string;
  data: CustomerProfileData;
  failed: boolean;
  /** Each answers whether it was saved. */
  onRename: (name: string) => Promise<boolean>;
  onLocale: (locale: MessageLocale) => Promise<boolean>;
  onTag: (method: "POST" | "DELETE", tag: string) => Promise<boolean>;
};

const CONTACT = "inline-flex min-h-11 items-center underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink";

/** Who this is and the three things done most: a new order, a message, a call. */
export default function CustomerHeader({ locale, data, failed, onRename, onLocale, onTag }: Props) {
  const t = useTranslations("admin_customers");
  const tx = useTranslations("admin_tax_exempt");
  const { customer, metrics, tags } = data;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(customer.name);
  const [saving, setSaving] = useState(false);
  const [savingLocale, setSavingLocale] = useState(false);
  // No saved language reads as English, which is what the messages fall back to.
  const language = customer.locale ?? "en";

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const next = draft.trim();
    // The API rejects an empty name. Keep the editor open rather than closing on
    // a mistake the shop is in the middle of fixing.
    if (!next) return;
    if (next === customer.name) { setEditing(false); return; }
    setSaving(true);
    if (await onRename(next)) setEditing(false);
    setSaving(false);
  }

  async function saveLocale(id: MessageLocale) {
    if (id === language) return;
    setSavingLocale(true);
    await onLocale(id);
    setSavingLocale(false);
  }

  return (
    <section aria-label={customer.name}>
      <Card>
        <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
          <div className="flex min-w-0 flex-[1_1_320px] gap-3.5">
            <span className="hidden pt-1 sm:block"><Avatar name={customer.name} /></span>
            <div className="min-w-0 flex-1">
              {editing ? (
                <form onSubmit={(e) => void saveName(e)} className="flex flex-wrap items-end gap-2">
                  <Field label={t("name_label")} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus className="flex-[1_1_220px]" />
                  <AdminButton type="submit" variant="primary" disabled={saving}>{t("save_name")}</AdminButton>
                  <AdminButton type="button" onClick={() => setEditing(false)}>{t("cancel")}</AdminButton>
                </form>
              ) : (
                <div className="flex items-center gap-1">
                  <h1 className="min-w-0 font-display text-[28px] leading-[1.1] tracking-[-0.02em] text-ink [overflow-wrap:anywhere] sm:text-[32px]">{customer.name}</h1>
                  <button type="button" aria-label={t("edit_name")} onClick={() => { setDraft(customer.name); setEditing(true); }}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-mute-600 hover:bg-admin-neutral hover:text-ink focus-visible:outline-2 focus-visible:outline-rouge">
                    <PencilSimple size={18} aria-hidden />
                  </button>
                </div>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <SegmentBadge segment={metrics.segment} />
                {metrics.isVip && metrics.segment !== "vip" && <SegmentBadge segment="vip" />}
                {isExemptionValid(customer.taxExemption, localYmd()) && <StatusTag tone="good">{tx("badge")}</StatusTag>}
                {data.houseAccount && (
                  <Link href={`/${locale}/admin/accounts/${data.houseAccount.id}`} className="inline-flex min-h-11 items-center text-[15px] font-medium text-rouge underline-offset-2 hover:underline">
                    {t("house_account_badge", { name: data.houseAccount.name })}
                  </Link>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 text-[15px] text-mute-600">
                <a href={`tel:${customer.phone}`} className={CONTACT}>{customer.phone}</a>
                {customer.email && <a href={`mailto:${customer.email}`} className={CONTACT}>{customer.email}</a>}
                {customer.messagingChannel && customer.messagingChannel !== "none" && <span>{t("channel_label")}: {customer.messagingChannel}</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/${locale}/admin/intake?phone=${encodeURIComponent(customer.phone)}`} className={buttonClass("primary")}>
              <Plus size={18} weight="bold" aria-hidden /> {t("new_order_cta")}
            </Link>
            <AdminButton icon={WhatsappLogo} href={whatsappHref(customer.phone)} target="_blank" rel="noreferrer">{t("whatsapp")}</AdminButton>
            <AdminButton icon={Phone} href={`tel:${customer.phone}`}>{t("call")}</AdminButton>
          </div>
        </div>
        {failed && <div className="mt-4"><Notice>{t("error_save")}</Notice></div>}
        <div className="mt-4 grid gap-4 border-t border-admin-line pt-4 md:grid-cols-[auto_1fr] md:gap-8">
          <Choices as="radio" look="segmented" showLabel label={t("locale_label")} value={language} onChange={(id) => void saveLocale(id)}
            options={LANGUAGE_CHIPS.map((c) => ({ id: c.id, label: c.label, disabled: savingLocale }))} />
          <ChipEditor label={t("tags")} items={tags} addLabel={t("add_tag")} placeholder={t("tag_placeholder")}
            removeLabel={(name) => t("remove_item", { name })} onAdd={(v) => onTag("POST", v)} onRemove={(v) => onTag("DELETE", v)} />
        </div>
      </Card>
    </section>
  );
}
