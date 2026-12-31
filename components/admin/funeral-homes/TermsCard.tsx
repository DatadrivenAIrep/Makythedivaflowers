"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Field from "@/components/admin/ui/Field";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import { SLUG_MAX, slugify, startProblem } from "@/lib/funeral-partner-defaults";
import type { PartnerDetail } from "@/lib/funeral-partner-overview";
import { formatDateOnly, isRealDay } from "@/lib/format-datetime";
import { shopDateStr } from "@/lib/tv-slots";
import type { Terms } from "@/types/funeral-partner";
import TermsFields, { draftOf, useTermsSentence, type TermsDraft } from "./TermsFields";
import { monthName, readTerms, type Locale } from "./shared";

export type StatusAction = "active" | "paused" | "ended";

type Props = {
  locale: Locale;
  data: PartnerDetail;
  busy: boolean;
  outcome: Outcome | null;
  /** The slug and the start go along only with the first activation. */
  onStatus: (status: StatusAction, first?: { slug: string; startedOn: string }) => void;
  onSaveTerms: (terms: Terms) => void;
  /** Bumped when terms were saved: the form closes. */
  saved: number;
};

export default function TermsCard({ locale, data, busy, outcome, onStatus, onSaveTerms, saved }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const sentence = useTermsSentence();
  const { partner, nextTerms } = data;
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ draft: TermsDraft; at: number } | null>(null);
  const open = editing && editing.at === saved ? editing.draft : null;
  const terms = open ? readTerms(open.base, open.top, open.threshold, open.payDays) : null;
  const first = partner.startedOn === null;
  const slug = typedSlug ?? partner.slug ?? slugify(partner.name);
  const today = shopDateStr(new Date());
  const [startedOn, setStartedOn] = useState(today);
  const startError = isRealDay(startedOn) ? startProblem(startedOn, today) : null;
  const canActivate = !first || (slug !== "" && isRealDay(startedOn) && !startError);
  const describe = (x: Terms) => `${sentence(x)} ${t("pay_within", { days: x.payDays })}`;
  const activate = partner.status !== "active";

  return (
    <section aria-label={t("agreement_title")}>
      <Card className="space-y-3">
        <SectionTitle title={t("agreement_title")}
          note={[
            partner.startedOn && t("agreement_since", { date: formatDateOnly(partner.startedOn, locale) }),
            partner.endedOn && t("agreement_ended", { date: formatDateOnly(partner.endedOn, locale) }),
          ].filter(Boolean).join(" · ") || undefined} />
        <Result outcome={outcome} className="" />
        <div className="text-[15px] text-ink">
          <p>{describe(data.terms)}</p>
          {nextTerms && <p className="mt-1 text-mute-600">{t("next_terms", { month: monthName(nextTerms.month, locale) })} {describe(nextTerms.terms)}</p>}
        </div>

        {open ? (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (terms) onSaveTerms(terms); }}>
            <TermsFields draft={open} terms={terms} onChange={(draft) => setEditing({ draft, at: saved })} />
            <p className="text-[15px] font-medium text-ink">{t("terms_would_apply", { month: monthName(data.termsApplyFrom, locale) })}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <AdminButton type="button" disabled={busy} onClick={() => setEditing(null)}>{t("cancel")}</AdminButton>
              <AdminButton type="submit" variant="primary" disabled={busy || !terms}>{t("save_terms")}</AdminButton>
            </div>
          </form>
        ) : (
          <AdminButton disabled={busy} onClick={() => setEditing({ draft: draftOf(nextTerms?.terms ?? data.terms), at: saved })}>{t("change_terms")}</AdminButton>
        )}

        <div className="space-y-3 border-t border-admin-line pt-3">
          {first && (
            <>
              <Field label={t("form_slug")} maxLength={SLUG_MAX} autoCapitalize="none" value={slug} onChange={(e) => setTypedSlug(e.target.value.toLowerCase())} />
              <p className="text-[13px] text-mute-600">{t("slug_until_activation")}</p>
              <Field type="date" label={t("form_start")} value={startedOn} max={today} error={startError ? t(`error_${startError}`) : undefined} onChange={(e) => setStartedOn(e.target.value)} />
              <p className="text-[13px] text-mute-600">{t("start_about")}</p>
            </>
          )}
          <div className="flex flex-wrap gap-2">
            {activate && (
              <AdminButton variant="outline" disabled={busy || !canActivate} onClick={() => onStatus("active", first ? { slug, startedOn } : undefined)}>{t("activate")}</AdminButton>
            )}
            {partner.status === "active" && <AdminButton disabled={busy} onClick={() => onStatus("paused")}>{t("pause")}</AdminButton>}
            {(partner.status === "active" || partner.status === "paused") && (
              <AdminButton variant="danger" disabled={busy} onClick={() => onStatus("ended")}>{t("end_agreement")}</AdminButton>
            )}
          </div>
        </div>
      </Card>
    </section>
  );
}
