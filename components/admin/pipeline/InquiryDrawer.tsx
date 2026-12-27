"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { EnvelopeSimple, Phone, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { Select, TextArea } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import SidePanel from "@/components/admin/ui/SidePanel";
import { whatsappHref } from "@/lib/format";
import { formatDateOnly, formatDateTime } from "@/lib/format-datetime";
import { ACTIVE_STAGES } from "@/lib/pipeline";
import type { InquiryDetail } from "@/lib/inquiry-storage-db";
import EventSheetButton from "./EventSheetButton";
import MarkLost from "./MarkLost";

type Props = {
  detail: InquiryDetail;
  locale: string;
  onClose: () => void;
  onChanged: (next: InquiryDetail) => void;
  /** The inquiry's event sheet, when it has one. */
  eventId?: string;
};
type Place = "stage" | "notes" | "lost";

export default function InquiryDrawer({ detail, locale, onClose, onChanged, eventId }: Props) {
  const t = useTranslations("admin_pipeline");
  const { inquiry, changes } = detail;
  const [saved, setSaved] = useState({ notes: inquiry.notes ?? "", followUp: inquiry.followUpDate ?? "" });
  const [notes, setNotes] = useState(saved.notes);
  const [followUp, setFollowUp] = useState(saved.followUp);
  const [busy, setBusy] = useState(false);
  const [failedAt, setFailedAt] = useState<Place | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [losing, setLosing] = useState(false);
  const inFlight = useRef(false);
  const unsaved = notes !== saved.notes || followUp !== saved.followUp;

  async function patch(at: Place, body: unknown): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true); setFailedAt(null); setJustSaved(false);
    try {
      const res = await fetch(`/api/admin/inquiries/${inquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(String(res.status));
      onChanged((await res.json()) as InquiryDetail);
      return true;
    } catch {
      setFailedAt(at);
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function saveNotes(e: React.FormEvent) {
    e.preventDefault();
    if (await patch("notes", { notes, followUpDate: followUp })) { setSaved({ notes, followUp }); setJustSaved(true); }
  }

  const canLeave = () => !unsaved || window.confirm(t("unsaved_confirm"));

  const facts: [string, React.ReactNode][] = [];
  if (inquiry.budgetBand) facts.push([t("form_budget"), t(`band_${inquiry.budgetBand}`)]);
  if (inquiry.eventDate) facts.push([t("event_date"), formatDateOnly(inquiry.eventDate, locale)]);
  if (inquiry.venue) facts.push([t("venue"), inquiry.venue]);
  if (inquiry.guests != null) facts.push([t("guests"), inquiry.guests]);
  if (inquiry.company) facts.push([t("company"), inquiry.company]);
  if (inquiry.frequency) facts.push([t("frequency"), t.has(`freq_${inquiry.frequency}`) ? t(`freq_${inquiry.frequency}`) : inquiry.frequency]);
  if (inquiry.lostReason) facts.push([t("lost_reason"), inquiry.lostReason]);

  return (
    <SidePanel size="xl" closeLabel={t("close")} dismissible={!busy} onClose={() => { if (canLeave()) onClose(); }}
      title={<><span>{inquiry.contactName}</span> <span className="text-mute-500">· {t(`type_${inquiry.type}`)}</span></>}>
      <div className="space-y-7">
        <div className="flex flex-wrap gap-2">
          <AdminButton href={`tel:${inquiry.contactPhone}`} icon={Phone}>{t("call")}</AdminButton>
          <AdminButton href={whatsappHref(inquiry.contactPhone)} target="_blank" rel="noreferrer" icon={WhatsappLogo}>{t("whatsapp")}</AdminButton>
          <AdminButton href={`mailto:${inquiry.contactEmail}`} icon={EnvelopeSimple}>{t("email")}</AdminButton>
        </div>

        {(facts.length > 0 || inquiry.vibe) && (
          <section className="space-y-3">
            <SectionTitle title={t("details")} />
            {facts.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
                {facts.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[13px] text-mute-600">{label}</dt>
                    <dd className="text-[15px] text-ink [overflow-wrap:anywhere]">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {inquiry.vibe && (
              <div>
                <p className="text-[13px] text-mute-600">{t("vibe")}</p>
                <p className="whitespace-pre-line text-[15px] text-ink [overflow-wrap:anywhere]">{inquiry.vibe}</p>
              </div>
            )}
          </section>
        )}

        {inquiry.type !== "contact" && (
          <EventSheetButton key={inquiry.id} inquiryId={inquiry.id} eventId={eventId} locale={locale} canLeave={canLeave} />
        )}

        <section className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <Select label={t("stage_label")} className="min-w-44 flex-1" value={inquiry.stage} disabled={busy}
              onChange={(e) => void patch("stage", { stage: e.target.value })}>
              {ACTIVE_STAGES.map((s) => <option key={s} value={s}>{t(`stage_${s}`)}</option>)}
              {inquiry.stage === "perdido" && <option value="perdido">{t("stage_perdido")}</option>}
            </Select>
            <AdminButton variant="ghost" disabled={busy} onClick={() => { setFailedAt(null); setLosing(true); }}>{t("mark_lost")}</AdminButton>
          </div>
          {failedAt === "stage" && <Notice>{t("save_failed")}</Notice>}
        </section>

        <form onSubmit={(e) => void saveNotes(e)} className="space-y-3">
          <TextArea label={t("notes")} rows={4} maxLength={4000} placeholder={t("notes_placeholder")} value={notes}
            onChange={(e) => { setNotes(e.target.value); setJustSaved(false); }} />
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t("follow_up_date")} type="date" className="min-w-44 flex-1" value={followUp}
              onChange={(e) => { setFollowUp(e.target.value); setJustSaved(false); }} />
            <AdminButton type="submit" variant="primary" disabled={busy}>{busy ? t("saving") : t("save")}</AdminButton>
          </div>
          {failedAt === "notes" && <Notice>{t("save_failed")}</Notice>}
          {justSaved && !unsaved && <p role="status" className="text-[15px] font-medium text-admin-good-ink">{t("saved")}</p>}
        </form>

        <section className="space-y-3">
          <SectionTitle title={t("history")} />
          <ul className="divide-y divide-admin-line">
            {changes.map((c) => (
              <li key={c.id} className="py-2 text-[15px] text-ink">
                <span className="[overflow-wrap:anywhere]">{c.summary}</span>
                <span className="block text-[13px] text-mute-600">{formatDateTime(c.at, locale)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {losing && (
        <MarkLost name={inquiry.contactName} busy={busy} failed={failedAt === "lost"} onClose={() => { setFailedAt(null); setLosing(false); }}
          onConfirm={(reason) => { void patch("lost", { lost: { reason } }).then((ok) => { if (ok) setLosing(false); }); }} />
      )}
    </SidePanel>
  );
}
