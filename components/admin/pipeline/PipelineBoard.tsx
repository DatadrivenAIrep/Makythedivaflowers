"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import StatBand from "@/components/admin/ui/StatBand";
import { money } from "@/components/admin/ui/money";
import { ACTIVE_STAGES, activeLeads, followUpsDue, groupByStage, type Stage } from "@/lib/pipeline";
import { shopDateStr } from "@/lib/tv-slots";
import type { Inquiry, InquiryDetail } from "@/lib/inquiry-storage-db";
import InquiryCard from "./InquiryCard";
import InquiryDrawer from "./InquiryDrawer";
import NewLeadForm from "./NewLeadForm";

type Payload = {
  inquiries: Inquiry[];
  stats: { counts: Record<Stage, number>; openValueCents: number };
  /** inquiryId → its event sheet, for the inquiries that have one. */
  eventIds?: Record<string, string>;
};
type Props = { locale: string; initial: Payload };

export default function PipelineBoard({ locale, initial }: Props) {
  const t = useTranslations("admin_pipeline");
  const [data, setData] = useState<Payload>(initial);
  const [openDetail, setOpenDetail] = useState<InquiryDetail | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(false);

  async function refresh() {
    try {
      const res = await fetch("/api/admin/inquiries", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as Payload);
      setError(false);
    } catch {
      setError(true);
    }
  }

  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => { if (!timer) timer = setInterval(() => void refreshRef.current(), 20_000); };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const onVis = () => {
      if (document.visibilityState === "visible") { void refreshRef.current(); start(); }
      else stop();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    return () => { stop(); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  /** The last lead pressed: a slower answer for an earlier one must not take its place. */
  const wanted = useRef<string | null>(null);
  async function open(id: string) {
    wanted.current = id;
    try {
      // Only marks it as seen; the lead opens either way.
      await fetch(`/api/admin/inquiries/${id}/ack`, { method: "POST" }).catch(() => {});
      const res = await fetch(`/api/admin/inquiries/${id}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const detail = (await res.json()) as InquiryDetail;
      if (wanted.current !== id) return;
      setOpenDetail(detail);
      setError(false);
    } catch {
      if (wanted.current === id) setError(true);
    }
  }

  const groups = groupByStage(data.inquiries);
  const due = followUpsDue(data.inquiries, shopDateStr(new Date()));

  return (
    <div className="mx-auto max-w-[1216px] space-y-6">
      <PageHeading title={t("title")} description={t("description")}
        actions={<AdminButton variant="outline" icon={Plus} onClick={() => setAdding(true)}>{t("new_lead")}</AdminButton>} />

      {error && <Notice action={<AdminButton onClick={() => void refresh()}>{t("retry")}</AdminButton>}>{t("error_load")}</Notice>}

      <StatBand items={[
        { id: "open-value", label: t("open_value"), value: money(data.stats.openValueCents) },
        { id: "active", label: t("active_leads"), value: String(activeLeads(data.inquiries)) },
        { id: "follow-ups", label: t("follow_ups_due"), value: String(due), highlight: due > 0 },
      ]} />

      {/* Below 1024 px the five stages slide sideways inside this block; the keyboard can slide it too.
          `relative` keeps the hidden texts for screen readers inside it: without it they widen the page. */}
      <div role="region" aria-label={t("title")} tabIndex={0}
        className="relative -mx-4 flex snap-x scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-2 focus-visible:outline-2 focus-visible:outline-rouge lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
        {ACTIVE_STAGES.map((stage) => (
          <section key={stage} aria-labelledby={`stage-${stage}`} className="w-[272px] shrink-0 snap-start space-y-2.5 rounded-[20px] bg-admin-neutral p-3 lg:w-auto lg:min-w-0">
            <div className="flex items-baseline gap-2 px-1">
              <h2 id={`stage-${stage}`} className="text-[15px] font-bold text-ink">{t(`stage_${stage}`)}</h2>
              <span className="text-sm text-mute-600">{data.stats.counts[stage]}</span>
            </div>
            {groups[stage].length === 0
              ? <p className="px-1 pb-1 text-[15px] text-mute-600">{t("empty_stage")}</p>
              : groups[stage].map((i) => <InquiryCard key={i.id} inquiry={i} locale={locale} onOpen={() => void open(i.id)} />)}
          </section>
        ))}
      </div>

      {openDetail && (
        <InquiryDrawer
          detail={openDetail}
          eventId={data.eventIds?.[openDetail.inquiry.id]}
          locale={locale}
          onClose={() => { setOpenDetail(null); void refresh(); }}
          onChanged={(next) => { setOpenDetail(next); void refresh(); }}
        />
      )}
      {adding && (
        <NewLeadForm onClose={() => { setAdding(false); void refresh(); }} onCreated={() => { setAdding(false); void refresh(); }} />
      )}
    </div>
  );
}
