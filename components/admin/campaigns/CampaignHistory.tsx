"use client";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import type { Campaign } from "@/lib/campaign-storage";
import { formatDate } from "@/lib/format-datetime";
import CampaignStatusBadge from "./CampaignStatusBadge";

type Props = {
  /** null until the first answer. */
  campaigns: Campaign[] | null;
  locale: string;
  failed: boolean;
  busy: boolean;
  onRetry: () => void;
  onOpenDraft: (id: string) => void;
};

export default function CampaignHistory({ campaigns, locale, failed, busy, onRetry, onOpenDraft }: Props) {
  const t = useTranslations("admin_campaigns");
  return (
    <section id="campaign-history" className="scroll-mt-32 space-y-3">
      <SectionTitle title={t("history")} note={campaigns?.length} />
      {failed && <Notice action={<AdminButton onClick={onRetry}>{t("retry")}</AdminButton>}>{t("error_load")}</Notice>}
      {!campaigns?.length ? !failed && <Card><EmptyState loaded={campaigns !== null}>{t("empty")}</EmptyState></Card> : (
        <Card className="p-0 sm:px-0">
          <ul className="divide-y divide-admin-line">
            {campaigns.map((c) => {
              const draft = c.status === "draft";
              const counted = c.status === "sent"; // the server only writes these once it finishes
              const counts = [
                [t("col_recipients"), !draft, c.recipientCount], [t("col_sent"), counted, c.sentCount], [t("col_failed"), counted, c.failedCount],
              ] as const;
              return (
                <li key={c.id} className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_21rem_6rem] lg:items-center">
                  <div className="min-w-0">
                    <p id={`campaign-${c.id}`} className="line-clamp-2 text-[15px] text-ink [overflow-wrap:anywhere]">{c.bodyEs}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <CampaignStatusBadge status={c.status} />
                      <span className="text-[13px] text-mute-600">{formatDate(c.createdAt, locale)}</span>
                    </div>
                  </div>
                  <dl className="grid grid-cols-3 gap-3">
                    {counts.map(([label, known, n], i) => (
                      <div key={label}>
                        <dt className="text-[13px] text-mute-600">{label}</dt>
                        <dd className={`font-display text-lg ${i === 2 && known && n > 0 ? "text-admin-urgent-ink" : "text-ink"}`}>{known ? n : "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  {draft && (
                    <AdminButton className="justify-self-start lg:justify-self-end" disabled={busy} aria-describedby={`campaign-${c.id}`} onClick={() => onOpenDraft(c.id)}>
                      {t("open_draft")}
                    </AdminButton>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </section>
  );
}
