"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import AddressAutocomplete from "@/components/admin/intake/AddressAutocomplete";
import Card from "@/components/admin/ui/Card";
import Field, { TextArea } from "@/components/admin/ui/Field";
import { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import Switch from "@/components/admin/ui/Switch";
import { formatPhoneUS } from "@/lib/format";
import type { Address } from "@/types/address";
import type { Partner } from "@/types/funeral-partner";
import { missingHomeFields } from "./shared";

export type HomePatch = { name?: string; phone?: string; address?: Address; w9Received?: boolean; notes?: string | null };

type Draft = { name: string; phone: string; street1: string; street2: string; city: string; state: string; zip: string; w9: boolean; notes: string };

type Props = {
  partner: Partner;
  busy: boolean;
  outcome: Outcome | null;
  onSave: (patch: HomePatch) => void;
  /** Bumped when it was saved: the form closes. */
  saved: number;
};

const draftOf = (p: Partner): Draft => ({
  name: p.name, phone: p.phone ? formatPhoneUS(p.phone) : "",
  street1: p.address.street1, street2: p.address.street2 ?? "", city: p.address.city, state: p.address.state, zip: p.address.zip,
  w9: p.w9Received, notes: p.notes ?? "",
});

const addressOf = (d: Draft): Address => ({
  street1: d.street1.trim(), ...(d.street2.trim() ? { street2: d.street2.trim() } : {}),
  city: d.city.trim(), state: d.state.trim().toUpperCase(), zip: d.zip.trim(), country: "US",
});

/** Only what was changed here, so saving a phone never undoes someone else's new address. */
function changes(from: Draft, to: Draft): HomePatch {
  const address = addressOf(to);
  return {
    ...(to.name.trim() !== from.name ? { name: to.name.trim() } : {}),
    ...(to.phone.trim() !== from.phone ? { phone: to.phone.trim() } : {}),
    ...(JSON.stringify(address) !== JSON.stringify(addressOf(from)) ? { address } : {}),
    ...(to.w9 !== from.w9 ? { w9Received: to.w9 } : {}),
    ...(to.notes.trim() !== from.notes ? { notes: to.notes.trim() || null } : {}),
  };
}

export default function HomeCard({ partner, busy, outcome, onSave, saved }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const [editing, setEditing] = useState<{ from: Draft; draft: Draft; at: number } | null>(null);
  const open = editing && editing.at === saved ? editing : null;
  const draft = open?.draft;
  const patch = open ? changes(open.from, open.draft) : {};
  const missing = draft ? missingHomeFields(draft).map((key) => t(key)) : [];
  const ready = !busy && missing.length === 0 && Object.keys(patch).length > 0;
  const set = (next: Partial<Draft>) => setEditing((e) => e && { ...e, draft: { ...e.draft, ...next } });
  const { address } = partner;

  return (
    <section aria-label={t("home_title")}>
      <Card className="space-y-3">
        <SectionTitle title={t("home_title")} />
        <Result outcome={outcome} className="" />
        {draft ? (
          <form className="space-y-3" onKeyDown={ignoreHeldEnter} onSubmit={(e) => { e.preventDefault(); if (ready) onSave(patch); }}>
            <Field label={t("form_name")} maxLength={80} value={draft.name} onChange={(e) => set({ name: e.target.value })} />
            <Field label={t("form_phone")} maxLength={20} inputMode="tel" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} />
            <AddressAutocomplete label={t("form_street")} maxLength={120} value={draft.street1}
              // A Google pick is another place: the old suite, city and ZIP must not stay.
              onChange={(street1, replaced) => set(replaced ? { street1, street2: "", city: "", zip: "" } : { street1 })}
              onSelect={(a) => set({ street1: a.street1, street2: a.street2 ?? "", city: a.city, state: a.state, zip: a.zip })} />
            <Field label={t("form_street2")} maxLength={120} value={draft.street2} onChange={(e) => set({ street2: e.target.value })} />
            <Field label={t("form_city")} maxLength={80} value={draft.city} onChange={(e) => set({ city: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("form_state")} maxLength={2} value={draft.state} onChange={(e) => set({ state: e.target.value })} />
              <Field label={t("form_zip")} inputMode="numeric" maxLength={10} value={draft.zip} onChange={(e) => set({ zip: e.target.value })} />
            </div>
            <div className="flex items-center justify-between gap-3 text-[15px] text-ink">
              <span aria-hidden>{t("form_w9")}</span>
              <Switch label={t("form_w9")} checked={draft.w9} onChange={(w9) => set({ w9 })} onText={t("yes")} offText={t("no")} />
            </div>
            <TextArea label={t("form_notes")} rows={3} maxLength={2000} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
            <p className="text-[13px] text-mute-600">{t("notes_about")}</p>
            {partner.slug && <p className="text-[13px] text-mute-600">{t("home_link_stays")}</p>}
            {missing.length > 0 && <p className="text-[13px] text-mute-600">{t("still_missing", { fields: missing.join(", ") })}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <AdminButton type="button" disabled={busy} onClick={() => setEditing(null)}>{t("cancel")}</AdminButton>
              <AdminButton type="submit" variant="primary" disabled={!ready}>{t("save_home")}</AdminButton>
            </div>
          </form>
        ) : (
          <>
            <dl className="grid gap-3 text-[15px] text-ink [overflow-wrap:anywhere] sm:grid-cols-2">
              <div>
                <dt className="text-[13px] text-mute-500">{t("form_phone")}</dt>
                <dd>{partner.phone ? formatPhoneUS(partner.phone) : t("home_no_phone")}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-mute-500">{t("form_street")}</dt>
                <dd>{[address.street1, address.street2, address.city, `${address.state} ${address.zip}`].filter(Boolean).join(", ")}</dd>
              </div>
              <div>
                <dt className="text-[13px] text-mute-500">W-9</dt>
                <dd>{t(partner.w9Received ? "w9_received" : "w9_missing")}</dd>
              </div>
              {partner.notes && (
                <div>
                  <dt className="text-[13px] text-mute-500">{t("form_notes")}</dt>
                  <dd className="whitespace-pre-line">{partner.notes}</dd>
                </div>
              )}
            </dl>
            <AdminButton disabled={busy} onClick={() => { const from = draftOf(partner); setEditing({ from, draft: from, at: saved }); }}>{t("change_home")}</AdminButton>
          </>
        )}
      </Card>
    </section>
  );
}
