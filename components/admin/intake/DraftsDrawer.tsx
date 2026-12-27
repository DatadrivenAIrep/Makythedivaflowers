"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowsClockwise } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Notice from "@/components/admin/ui/Notice";
import SidePanel from "@/components/admin/ui/SidePanel";
import { money } from "@/components/admin/ui/money";
import { formatDateTime } from "@/lib/format-datetime";
import type { OrderDraft, OrderDraftDetail, DraftPayload } from "@/types/draft";

type Props = {
  locale: string;
  onResume: (payload: DraftPayload, id: string) => void;
  onClose: () => void;
  onDeleted?: (id: string) => void;
};

export default function DraftsDrawer({ locale, onResume, onClose, onDeleted }: Props) {
  const t = useTranslations("admin_intake");
  const [drafts, setDrafts] = useState<OrderDraft[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [loadFailed, setLoadFailed] = useState(false);
  const [failedId, setFailedId] = useState<string | null>(null);

  function load() {
    setLoadFailed(false);
    fetch("/api/admin/orders/drafts")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => setDrafts(d.drafts as OrderDraft[]))
      .catch(() => setLoadFailed(true));
  }
  useEffect(load, []);

  async function resume(id: string) {
    setBusyId(id);
    setFailedId(null);
    try {
      const res = await fetch(`/api/admin/orders/drafts/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(String(res.status));
      const { draft } = (await res.json()) as { draft: OrderDraftDetail };
      onResume(draft.payload, draft.id);
    } catch {
      setFailedId(id);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    setFailedId(null);
    try {
      const res = await fetch(`/api/admin/orders/drafts/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      setDrafts((cur) => (cur ? cur.filter((d) => d.id !== id) : cur));
      onDeleted?.(id);
    } catch {
      setFailedId(id);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SidePanel title={t("drafts_title")} closeLabel={t("drafts_close")} onClose={onClose}>
      {loadFailed ? (
        <Notice action={<AdminButton type="button" icon={ArrowsClockwise} onClick={load}>{t("retry")}</AdminButton>}>{t("drafts_load_error")}</Notice>
      ) : drafts === null ? (
        <p role="status" className="text-[15px] text-mute-600">{t("drafts_loading")}</p>
      ) : drafts.length === 0 && (
        <p className="text-[15px] text-mute-600">{t("drafts_empty")}</p>
      )}
      <ul className="grid gap-3">
        {(drafts ?? []).map((d) => (
          <li key={d.id}>
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[17px] font-medium leading-tight text-ink [overflow-wrap:anywhere]">{d.label || t("draft_untitled")}</div>
                  <div className="mt-1 text-[13px] text-mute-600">
                    {t(d.itemCount === 1 ? "draft_items_one" : "draft_items_other", { count: d.itemCount })} · {t("draft_updated", { when: formatDateTime(d.updatedAt, locale) })}
                  </div>
                </div>
                <div className="shrink-0 font-display text-xl text-ink">{money(d.totalCents)}</div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <AdminButton type="button" disabled={busyId !== null} onClick={() => resume(d.id)}>{t("draft_resume")}</AdminButton>
                <AdminButton type="button" variant="danger" disabled={busyId !== null} onClick={() => remove(d.id)}>{t("draft_delete")}</AdminButton>
              </div>
              {failedId === d.id && <p role="alert" className="mt-2 text-[13px] text-admin-urgent-ink">{t("draft_action_error")}</p>}
            </Card>
          </li>
        ))}
      </ul>
    </SidePanel>
  );
}
