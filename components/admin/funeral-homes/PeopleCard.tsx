"use client";
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Copy } from "@phosphor-icons/react/dist/ssr";
import AdminButton, { buttonClass } from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import EmptyState from "@/components/admin/ui/EmptyState";
import Field, { FIELD, LABEL } from "@/components/admin/ui/Field";
import { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { formatPhoneUS } from "@/lib/format";
import { formatDateOnly } from "@/lib/format-datetime";
import { threadKey } from "@/lib/partner-thread";
import type { Partner, PartnerPerson } from "@/types/funeral-partner";
import type { Locale } from "./shared";

export type NewPerson = Pick<PartnerPerson, "name" | "phone" | "locale">;

type Props = {
  locale: Locale;
  partner: Partner;
  people: PartnerPerson[];
  portalUrl: string;
  portalOpen: boolean;
  /** Ids of those who asked for no messages. */
  optedOut: string[];
  smsOff: boolean;
  textsFrom: string | null;
  busy: boolean;
  outcome: Outcome | null;
  /** True once added: only then the form empties. */
  onAdd: (person: NewPerson) => Promise<boolean>;
  onRemove: (person: PartnerPerson) => void;
};

const EMPTY: NewPerson = { name: "", phone: "", locale: "en" };

export default function PeopleCard({ locale, partner, people, portalUrl, portalOpen, optedOut, smsOff, textsFrom, busy, outcome, onAdd, onRemove }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const [draft, setDraft] = useState(EMPTY);
  const set = (next: Partial<NewPerson>) => setDraft((d) => ({ ...d, ...next }));
  const person = { ...draft, name: draft.name.trim(), phone: draft.phone.trim() };
  const ready = !busy && person.name.length >= 2 && person.phone !== "";

  async function add() {
    if (ready && await onAdd(person)) setDraft(EMPTY);
  }

  return (
    <section aria-label={t("people_title")}>
      <Card className="space-y-3">
        <SectionTitle title={t("people_title")} />
        <p className="text-[15px] text-mute-600">{t("people_about")}</p>
        {smsOff && portalOpen && (
          <p className="rounded-xl bg-admin-attention px-3 py-2 text-[15px] text-admin-attention-ink">{t("people_sms_off")}</p>
        )}
        {people.length === 0 ? <EmptyState>{t("people_empty")}</EmptyState> : (
          <ul className="divide-y divide-admin-line text-[15px]">
            {people.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
                <div className="min-w-48 flex-1 [overflow-wrap:anywhere]">
                  <p className="font-bold text-ink">{p.name}</p>
                  <p className="text-mute-600"><span className="whitespace-nowrap">{formatPhoneUS(p.phone)}</span> · {t(`language_${p.locale}`)}</p>
                  {optedOut.includes(p.id) && <p className="text-ink">{t("person_opted_out")} {t("stop_about", { from: textsFrom ? formatPhoneUS(textsFrom) : "none" })}</p>}
                </div>
                <div className="flex gap-2">
                  <Link href={`/${locale}/admin/messages?c=${encodeURIComponent(threadKey({ homeId: partner.id, phone: p.phone }))}`}
                    aria-label={`${t("person_messages")} ${p.name}`} className={buttonClass("secondary")}>{t("person_messages")}</Link>
                  <AdminButton variant="danger" disabled={busy} aria-label={`${t("remove")} ${p.name}`} onClick={() => onRemove(p)}>{t("remove")}</AdminButton>
                </div>
              </li>
            ))}
          </ul>
        )}

        <Result outcome={outcome} className="" />
        {portalOpen ? (
          <form className="space-y-3 border-t border-admin-line pt-3" onKeyDown={ignoreHeldEnter} onSubmit={(e) => { e.preventDefault(); void add(); }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("person_name")} maxLength={80} autoComplete="off" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
              <Field label={t("person_phone")} type="tel" maxLength={20} autoComplete="off" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} />
            </div>
            <Choices label={t("person_language")} showLabel as="radio" value={draft.locale} onChange={(l) => set({ locale: l })}
              options={(["en", "es"] as const).map((l) => ({ id: l, label: t(`language_${l}`) }))} />
            <p className="text-[15px] text-ink">{t("person_consent")}</p>
            <AdminButton type="submit" variant="primary" disabled={!ready}>{t("person_add")}</AdminButton>
          </form>
        ) : (
          <p className="rounded-xl bg-admin-attention px-3 py-2 text-[15px] text-admin-attention-ink">
            {partner.status === "ended" && partner.endedOn
              ? t("portal_ended", { date: formatDateOnly(partner.endedOn, locale) }) : t("portal_no_agreement")}
          </p>
        )}

        <PortalAddress url={portalUrl} />
      </Card>
    </section>
  );
}

function PortalAddress({ url }: { url: string }) {
  const t = useTranslations("admin_funeral_homes");
  const [said, setSaid] = useState<Outcome | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  async function copy() {
    setSaid(null);
    try {
      await navigator.clipboard.writeText(url);
      setSaid({ ok: true, text: t("copied_portal") });
    } catch {
      // No clipboard (an old browser, or not a secure page): leave it ready to copy by hand.
      ref.current?.focus();
      ref.current?.select();
      setSaid({ ok: false, text: t("copy_by_hand") });
    }
  }

  return (
    <div className="space-y-3 border-t border-admin-line pt-3">
      <div>
        <label htmlFor={id} className={LABEL}>{t("portal_label")}</label>
        <textarea id={id} ref={ref} readOnly rows={2} value={url} onFocus={(e) => e.target.select()}
          className={`${FIELD} block resize-none py-2.5 [overflow-wrap:anywhere]`} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <AdminButton icon={Copy} onClick={() => void copy()}>{t("copy_portal")}</AdminButton>
        {/* Always there, so that a screen reader hears what is put in it. */}
        <p aria-live="polite" className={`text-[15px] font-medium ${said?.ok === false ? "text-admin-urgent-ink" : "text-admin-good-ink"}`}>{said?.text}</p>
      </div>
    </div>
  );
}
