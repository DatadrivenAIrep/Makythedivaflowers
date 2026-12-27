"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Avatar from "@/components/admin/ui/Avatar";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import SelectPill from "@/components/admin/ui/SelectPill";
import StatBand from "@/components/admin/ui/StatBand";
import { money } from "@/components/admin/ui/money";
import { formatDate } from "@/lib/format-datetime";
import type {
  CustomerListResult,
  CustomerSegmentFilter,
  CustomerSort,
} from "@/lib/customer-storage";
import type { BackfillPreview } from "@/lib/backfill-customers";
import SegmentBadge from "./SegmentBadge";
import BackfillBanner from "./BackfillBanner";

type Props = {
  locale: string;
  initial: CustomerListResult;
  allTags: string[];
  /** Paid orders not yet linked to a customer; drives the "Ligar pedidos" banner. */
  backfill?: BackfillPreview | null;
};

const SEGMENTS: Array<{ id: CustomerSegmentFilter | "all"; key: string }> = [
  { id: "all", key: "seg_all" },
  { id: "new", key: "seg_new" },
  { id: "recurring", key: "seg_recurring" },
  { id: "vip", key: "seg_vip" },
  { id: "at_risk", key: "seg_at_risk" },
  { id: "lapsed", key: "seg_lapsed" },
];

const SORTS: Array<{ id: CustomerSort; key: string }> = [
  { id: "last_order", key: "sort_last_order" },
  { id: "ltv", key: "sort_ltv" },
  { id: "orders", key: "sort_orders" },
  { id: "name", key: "sort_name" },
];

export default function CustomersList({ locale, initial, allTags, backfill }: Props) {
  const t = useTranslations("admin_customers");
  const [q, setQ] = useState("");
  const [segment, setSegment] = useState<CustomerSegmentFilter | "all">("all");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<CustomerSort>("last_order");
  const [data, setData] = useState<CustomerListResult>(initial);
  /** The filters `data` answers to: its next page only makes sense with those same ones. */
  const [shownQuery, setShownQuery] = useState("");
  /** Which request failed, so «try again» repeats that one. */
  const [failed, setFailed] = useState<"search" | "more" | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Only the newest request may write the list: answers can come back out of order.
  const seqRef = useRef(0);
  const firstRender = useRef(true);

  function query(): string {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (segment !== "all") sp.set("segment", segment);
    if (tag) sp.set("tag", tag);
    if (sort !== "last_order") sp.set("sort", sort);
    return sp.toString();
  }

  async function reload() {
    const seq = ++seqRef.current;
    const asked = query();
    setLoadingMore(false);
    try {
      const res = await fetch(`/api/admin/customers?${asked}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as CustomerListResult;
      if (seq !== seqRef.current) return;
      setData(next);
      setShownQuery(asked);
      setFailed(null);
    } catch {
      if (seq === seqRef.current) setFailed("search");
    }
  }

  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const handle = setTimeout(() => { void reload(); }, 250);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, segment, tag, sort]);

  const stale = query() !== shownQuery;
  async function loadMore() {
    if (!data.nextCursor || stale) return;
    const seq = ++seqRef.current;
    setLoadingMore(true);
    try {
      const page = new URLSearchParams(shownQuery);
      page.set("cursor", data.nextCursor);
      const res = await fetch(`/api/admin/customers?${page}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as CustomerListResult;
      if (seq !== seqRef.current) return;
      setData({ ...next, customers: [...data.customers, ...next.customers] });
      setFailed(null);
    } catch {
      if (seq === seqRef.current) setFailed("more");
    } finally {
      if (seq === seqRef.current) setLoadingMore(false);
    }
  }

  const s = data.stats;
  const retry = failed === "search" && <AdminButton onClick={() => void reload()}>{t("retry")}</AdminButton>;
  const notice = failed && <Notice action={retry}>{t("error_load")}</Notice>;

  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <PageHeading title={t("title")} />

      <div className="mt-5 flex flex-col gap-4">
        {backfill && <BackfillBanner preview={backfill} onLinked={() => { void reload(); }} />}

        <StatBand items={[
          { id: "total", label: t("stat_total"), value: String(s.total) },
          { id: "new_month", label: t("stat_new_month"), value: String(s.newThisMonth) },
          { id: "repeat_rate", label: t("stat_repeat_rate"), value: `${s.repeatRatePct}%` },
          { id: "at_risk", label: t("stat_at_risk"), value: String(s.atRiskCount) },
          { id: "lapsed", label: t("stat_lapsed"), value: String(s.lapsedCount) },
        ]} />

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-0 flex-[1_1_280px]">
            <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute-500" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search_placeholder")} aria-label={t("search_placeholder")}
              className="min-h-11 w-full rounded-full border border-ink/15 bg-white pl-11 pr-4 text-base text-ink placeholder:text-mute-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rouge sm:text-[15px]" />
          </div>
          {allTags.length > 0 && (
            <SelectPill label={t("tag_filter_label")} value={tag} onChange={setTag} active={tag !== ""}
              options={[{ id: "", label: t("tag_filter_all") }, ...allTags.map((tg) => ({ id: tg, label: tg }))]} />
          )}
          <SelectPill label={t("sort_label")} value={sort} onChange={(v) => setSort(v as CustomerSort)}
            options={SORTS.map((so) => ({ id: so.id, label: t(so.key) }))} />
        </div>
        <div>
          <Choices look="segmented" label={t("segment_label")} value={segment} onChange={setSegment}
            options={SEGMENTS.map((sg) => ({ id: sg.id, label: t(sg.key) }))} />
        </div>

        {failed === "search" && notice}

        <Card className={data.customers.length === 0 ? undefined : "@container p-0 sm:px-0"}>
          {data.customers.length === 0 ? <EmptyState>{t("empty")}</EmptyState> : (
            <table className="w-full text-[15px]">
              <thead>
                <tr className="border-b border-admin-line text-left text-[13px] text-mute-600 [&>th]:px-4 [&>th]:py-3 [&>th]:font-medium @3xl:[&>th]:px-5">
                  <th scope="col">{t("col_customer")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_phone")}</th>
                  <th scope="col" className="hidden text-right @3xl:table-cell">{t("col_orders")}</th>
                  <th scope="col" className="text-right">{t("col_ltv")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_last_order")}</th>
                </tr>
              </thead>
              <tbody>
                {data.customers.map((c) => {
                  const last = c.metrics.lastOrderAt ? formatDate(c.metrics.lastOrderAt, locale) : t("never");
                  return (
                    <tr key={c.id} className="border-b border-admin-line align-middle transition-colors last:border-0 hover:bg-admin-soft [&>td]:px-4 [&>td]:py-2.5 @3xl:[&>td]:px-5">
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="hidden @md:block"><Avatar name={c.name} /></span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2.5">
                              <Link href={`/${locale}/admin/customers/${c.id}`}
                                className="inline-flex min-h-11 min-w-11 items-center font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink">
                                {c.name}
                              </Link>
                              <SegmentBadge segment={c.metrics.segment} />
                            </div>
                            {/* Narrow cards have no room for these three columns. */}
                            <div className="text-[13px] text-mute-600 @3xl:hidden">{c.phone} · {t("col_orders")}: {c.metrics.orderCount} · {last}</div>
                            {c.tags.length > 0 && <div className="text-[13px] text-mute-600">{c.tags.join(" · ")}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap text-mute-600 @3xl:table-cell">{c.phone}</td>
                      <td className="hidden text-right @3xl:table-cell">{c.metrics.orderCount}</td>
                      <td className="whitespace-nowrap text-right font-display text-lg @3xl:text-xl">{money(c.metrics.ltvCents)}</td>
                      <td className="hidden whitespace-nowrap text-mute-600 @3xl:table-cell">{last}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>

        {failed === "more" && notice}
        {data.nextCursor && (
          <div className="text-center">
            <AdminButton onClick={() => void loadMore()} disabled={loadingMore || stale}>{t(loadingMore ? "loading_more" : "load_more")}</AdminButton>
          </div>
        )}
      </div>
    </div>
  );
}
