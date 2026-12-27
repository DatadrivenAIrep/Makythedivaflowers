"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import DashboardShell from "./DashboardShell";
import LedgerFilters, { type LedgerFilterValue } from "./LedgerFilters";
import OrderDetailDrawer from "./OrderDetailDrawer";
import AdminButton from "./AdminButton";
import LedgerBulkBar from "./LedgerBulkBar";
import LedgerRow, { LEDGER_COLUMNS } from "./LedgerRow";
import type { Order } from "@/types/order";

type ListResp = { orders: Order[]; nextCursor: string | null; approxTotal: number; hiddenCount: number };

function paramsToValue(sp: URLSearchParams): LedgerFilterValue {
  const list = (k: string) => {
    const arr = sp.getAll(k).flatMap((v) => v.split(",")).filter(Boolean);
    return arr.length ? arr : undefined;
  };
  return {
    q: sp.get("q") ?? undefined,
    from: sp.get("from") ?? undefined,
    to: sp.get("to") ?? undefined,
    paymentStatus: list("paymentStatus"),
    fulfillmentStatus: list("fulfillmentStatus"),
    source: list("source"),
    fulfillmentMethod: list("fulfillmentMethod"),
    showHidden: sp.get("showHidden") === "1" ? true : undefined,
  };
}

function valueToParams(v: LedgerFilterValue): URLSearchParams {
  const sp = new URLSearchParams();
  if (v.q) sp.set("q", v.q);
  if (v.from) sp.set("from", v.from);
  if (v.to) sp.set("to", v.to);
  for (const k of ["paymentStatus", "fulfillmentStatus", "source", "fulfillmentMethod"] as const) {
    for (const item of v[k] ?? []) sp.append(k, item);
  }
  if (v.showHidden) sp.set("showHidden", "1");
  return sp;
}

const LINK = "min-h-11 px-1 underline decoration-ink/30 underline-offset-2 hover:decoration-ink";

export default function LedgerView({ locale }: { locale: string }) {
  const t = useTranslations("admin_ledger");
  const td = useTranslations("admin_dashboard");
  const activeLocale = useLocale();
  const router = useRouter();
  const urlKey = useSearchParams().toString();
  // The filters live here and are copied to the address, which takes a moment to change:
  // reading them back from it would lose the first of two quick ticks.
  const [value, setValue] = useState(() => paramsToValue(new URLSearchParams(urlKey)));
  const lastUrl = useRef(urlKey);
  const onTheWay = useRef<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  /** The search `orders` answers; null until the first answer. */
  const [ordersKey, setOrdersKey] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [approxTotal, setApproxTotal] = useState(0);
  const [hiddenCount, setHiddenCount] = useState(0);
  const [loading, setLoading] = useState(false);
  /** The page that could not be loaded, to ask for that same one again. */
  const [failed, setFailed] = useState<{ cursor: string | null } | null>(null);
  const latest = useRef(0);
  const [drawerOrderId, setDrawerOrderId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (urlKey === lastUrl.current) return;
    lastUrl.current = urlKey;
    const mine = onTheWay.current.indexOf(urlKey);
    if (mine >= 0) { onTheWay.current = onTheWay.current.slice(mine + 1); return; }
    // Changed from outside (back, a link): the address is right.
    onTheWay.current = [];
    setValue(paramsToValue(new URLSearchParams(urlKey)));
  }, [urlKey]);

  const queryKey = valueToParams(value).toString();
  // A new search is a new list: start the selection over.
  useEffect(() => { setSelectedIds(new Set()); }, [queryKey]);

  const selectedOrders = orders.filter((o) => selectedIds.has(o.id));
  const allShownSelected = orders.length > 0 && orders.every((o) => selectedIds.has(o.id));
  function toggle(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAllShown() {
    setSelectedIds(allShownSelected ? new Set() : new Set(orders.map((o) => o.id)));
  }

  const fetchPage = useCallback(async (cursor: string | null) => {
    const mine = ++latest.current;
    setLoading(true);
    try {
      const sp = new URLSearchParams(queryKey);
      // "showHidden" is a view preference, not a query the API knows about: it
      // simply turns the noise filter off.
      const showHidden = sp.get("showHidden") === "1";
      sp.delete("showHidden");
      if (!showHidden) sp.set("hideInactive", "1");
      sp.set("limit", "50");
      if (cursor) sp.set("cursor", cursor);
      const res = await fetch(`/api/admin/orders?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`orders ${res.status}`);
      const body = (await res.json()) as ListResp;
      if (mine !== latest.current) return;
      setOrders((prev) => cursor ? [...prev, ...body.orders] : body.orders);
      setOrdersKey(queryKey);
      setNextCursor(body.nextCursor);
      setApproxTotal(body.approxTotal);
      setHiddenCount(body.hiddenCount ?? 0);
      setFailed(null);
    } catch {
      if (mine === latest.current) setFailed({ cursor });
    } finally {
      if (mine === latest.current) setLoading(false);
    }
  }, [queryKey]);

  useEffect(() => { setFailed(null); void fetchPage(null); }, [fetchPage]);

  function onChange(next: LedgerFilterValue) {
    const key = valueToParams(next).toString();
    if (key !== (onTheWay.current.at(-1) ?? lastUrl.current)) onTheWay.current.push(key);
    setValue(next);
    router.replace(`/${locale}/admin/dashboard/ledger?${key}`);
  }

  const answered = ordersKey === queryKey;
  // While a new search loads the previous list stays; if it fails, that list would pass for its answer.
  const listed = answered || !failed ? orders : [];

  return (
    <DashboardShell locale={locale}>
      <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
        <PageHeading title={td("nav_ledger")} />
        <div className="mt-5"><LedgerFilters value={value} onChange={onChange} /></div>

        <section className="mt-5 space-y-4">
          {failed && (
            <Notice action={<AdminButton variant="secondary" disabled={loading} onClick={() => void fetchPage(failed.cursor)}>{t("retry")}</AdminButton>}>
              {t("load_error")}
            </Notice>
          )}
          {listed.length === 0 && !failed && (
            <Card>
              <EmptyState loaded={answered}>
                {t("empty")}{" "}
                <button type="button" onClick={() => onChange({})} className={LINK}>{t("clear_filters")}</button>
              </EmptyState>
            </Card>
          )}
          {listed.length > 0 && (
            <Card className="p-0 sm:p-0">
              <div className={`grid items-center gap-x-3 border-b border-admin-line bg-admin-soft py-0.5 pl-1 pr-4 text-[13px] font-medium text-mute-600 ${LEDGER_COLUMNS}`}>
                <label className="flex min-h-11 w-fit cursor-pointer items-center lg:col-span-3">
                  <span className="grid w-11 shrink-0 place-items-center">
                    <input type="checkbox" checked={allShownSelected} onChange={toggleAllShown} className="size-[18px] accent-rouge" />
                  </span>
                  {t("bulk_select_all", { count: listed.length })}
                </label>
                <span className="hidden lg:block">{t("col_items")}</span>
                <span className="hidden lg:block">{t("payment")}</span>
                <span className="hidden lg:block">{t("col_status")}</span>
                <span className="hidden lg:block">{t("date")}</span>
                <span className="hidden text-right lg:block">{t("col_total")}</span>
              </div>
              <ul className="divide-y divide-admin-line">
                {listed.map((o) => (
                  <LedgerRow key={o.id} order={o} selected={selectedIds.has(o.id)} onOpen={setDrawerOrderId} onToggle={toggle} />
                ))}
              </ul>
            </Card>
          )}
          {(answered || listed.length > 0) && (
            <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-mute-600">
              <span>{t("showing", { shown: listed.length, total: approxTotal })}</span>
              {!value.showHidden && hiddenCount > 0 && (
                <button type="button" onClick={() => onChange({ ...value, showHidden: true })} className={LINK}>
                  {t("hidden_count", { count: hiddenCount })}
                </button>
              )}
              {value.showHidden && (
                <button type="button" onClick={() => onChange({ ...value, showHidden: undefined })} className={LINK}>
                  {t("hide_inactive")}
                </button>
              )}
              {nextCursor && (
                <AdminButton variant="secondary" onClick={() => void fetchPage(nextCursor)} disabled={loading}>
                  {t("load_more")}
                </AdminButton>
              )}
            </footer>
          )}
        </section>

        {selectedOrders.length > 0 && (
          <LedgerBulkBar
            selected={selectedOrders}
            locale={activeLocale === "es" ? "es" : "en"}
            onDone={() => { void fetchPage(null); }}
            onClear={() => setSelectedIds(new Set())}
          />
        )}
      </div>

      {drawerOrderId && (
        <OrderDetailDrawer
          orderId={drawerOrderId}
          onClose={() => setDrawerOrderId(null)}
          onChanged={() => { void fetchPage(null); }}
        />
      )}
    </DashboardShell>
  );
}
