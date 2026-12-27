"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import DayNav from "@/components/admin/ui/DayNav";
import EmptyState from "@/components/admin/ui/EmptyState";
import { FIELD } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import DashboardShell from "./DashboardShell";
import OrderDetailDrawer from "./OrderDetailDrawer";
import AdminButton from "./AdminButton";
import DeliverSheet from "./DeliverSheet";
import RunSheetList, { type RunSheetViewMode } from "./RunSheetList";
import type { Order } from "@/types/order";
import { cn } from "@/lib/cn";
import { localYmd } from "@/lib/format-datetime";
import { addDaysStr } from "@/lib/tv-slots";

type RunSheetResp = { orders: Order[]; photoOrderIds?: string[] };
type Sheet = { date: string; orders: Order[]; photoOrderIds: string[] };

/** Past this many, one slice per delivery is too thin to count. */
const MAX_SLICES = 12;

export const RUN_SHEET_VIEW_KEY = "diva_run_sheet_view";

function readStoredView(): RunSheetViewMode {
  try {
    return localStorage.getItem(RUN_SHEET_VIEW_KEY) === "zone" ? "zone" : "time";
  } catch {
    return "time";
  }
}

function todayISO(): string { return localYmd(); }

export default function RunSheetView({ locale }: { locale: string }) {
  const t = useTranslations("admin_dashboard");
  const [date, setDate] = useState(todayISO());
  // The last answer, with the day it is about: it only shows under that day.
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const [drawerOrderId, setDrawerOrderId] = useState<string | null>(null);
  const [delivering, setDelivering] = useState<Order | null>(null);
  // Starts at "time" on the server and first render (no hydration mismatch),
  // then picks up the remembered choice.
  const [view, setView] = useState<RunSheetViewMode>("time");

  // The server may already be in tomorrow, so the date is only written in the browser.
  const [inBrowser, setInBrowser] = useState(false);

  useEffect(() => { setInBrowser(true); setView(readStoredView()); }, []);

  function chooseView(next: RunSheetViewMode) {
    setView(next);
    try { localStorage.setItem(RUN_SHEET_VIEW_KEY, next); } catch { /* private mode / blocked storage */ }
  }

  const fetchSheet = useCallback(async (d: string) => {
    const mine = ++latest.current;
    try {
      const res = await fetch(`/api/admin/orders/run-sheet?date=${d}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`run-sheet ${res.status}`);
      const body = (await res.json()) as RunSheetResp;
      if (mine !== latest.current) return;
      setSheet({ date: d, orders: body.orders, photoOrderIds: body.photoOrderIds ?? [] });
      setFailed(false);
    } catch {
      if (mine === latest.current) setFailed(true);
    }
  }, []);

  useEffect(() => { setFailed(false); void fetchSheet(date); }, [date, fetchSheet]);

  // An action can end after the day was changed: what gets reloaded is the day on screen by then.
  const dateRef = useRef(date);
  dateRef.current = date;
  const reload = () => fetchSheet(dateRef.current);

  const shown = sheet?.date === date ? sheet : null;
  const orders = shown?.orders ?? [];

  async function advance(orderId: string, status: "out-for-delivery" | "delivered") {
    if (status === "delivered") {
      // Every run-sheet row is a delivery order: offer the optional photo.
      const o = orders.find((x) => x.id === orderId);
      if (o) { setDelivering(o); return; }
    }
    try {
      await fetch(`/api/admin/orders/${orderId}/fulfillment`, {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
    } catch { /* offline: the reload below says so */ }
    await reload();
  }

  const total = orders.length;
  const done = orders.filter((o) => o.status === "delivered").length;

  return (
    <DashboardShell locale={locale}>
      <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
        <PageHeading
          wide
          title={date === todayISO() ? t("nav_run_sheet") : t("run_sheet_title_other")}
          eyebrow={inBrowser
            ? new Date(`${date}T12:00:00`).toLocaleDateString(locale === "en" ? "en-US" : "es-US", { weekday: "long", day: "numeric", month: "long" })
            : "\u00a0"}
          actions={
            <>
              <DayNav prevLabel={t("prev_day")} nextLabel={t("next_day")}
                onPrev={() => setDate(addDaysStr(date, -1))} onNext={() => setDate(addDaysStr(date, 1))}>
                <AdminButton variant="secondary" onClick={() => setDate(todayISO())}>{t("today_button")}</AdminButton>
              </DayNav>
              {/* Clearing the field is not a day: the one on screen stays. */}
              <input type="date" aria-label={t("date")} value={inBrowser ? date : ""} className={cn(FIELD, "w-auto flex-1 bg-white sm:flex-none")}
                onChange={(e) => { if (e.target.value) setDate(e.target.value); }} />
              <div className="w-full sm:w-auto">
                <Choices look="segmented" label={t("view_toggle_label")} value={view} onChange={chooseView}
                  options={[{ id: "time", label: t("view_by_time") }, { id: "zone", label: t("view_by_zone") }]} />
              </div>
            </>
          }
        />

        <div className="mt-6 space-y-6">
          {failed && (
            <Notice action={<AdminButton variant="secondary" onClick={() => void fetchSheet(date)}>{t("retry")}</AdminButton>}>
              {t("run_sheet_load_error")}
            </Notice>
          )}
          {!shown && !failed && <p role="status" className="text-[15px] text-mute-500">{t("loading")}</p>}
          {shown && !failed && total === 0 && <Card><EmptyState>{t("no_deliveries")}</EmptyState></Card>}
          {total > 0 && (
            <Card>
              <p data-testid="deliveries-progress" className="text-[15px] text-mute-600">
                {t.rich("deliveries_progress", {
                  done, total,
                  big: (chunks) => <span className="mr-1 font-display text-[30px] leading-tight text-ink">{chunks}</span>,
                })}
              </p>
              <div aria-hidden className="mt-2.5 flex h-2 gap-1">
                {total <= MAX_SLICES
                  ? orders.map((o, i) => <span key={o.id} className={`flex-1 rounded-full ${i < done ? "bg-admin-good-ink" : "bg-admin-neutral"}`} />)
                  : (
                    <span className="flex-1 overflow-hidden rounded-full bg-admin-neutral">
                      <span className="block h-full rounded-full bg-admin-good-ink" style={{ width: `${(done / total) * 100}%` }} />
                    </span>
                  )}
              </div>
            </Card>
          )}

          <RunSheetList orders={orders} locale={locale} view={view} photoOrderIds={shown?.photoOrderIds} onOpen={setDrawerOrderId} onAdvance={advance} />
        </div>
      </div>

      {delivering && (
        <DeliverSheet
          order={delivering}
          onClose={() => setDelivering(null)}
          onDelivered={() => { setDelivering(null); void reload(); }}
        />
      )}

      {drawerOrderId && (
        <OrderDetailDrawer
          orderId={drawerOrderId}
          onClose={() => setDrawerOrderId(null)}
          onChanged={() => { void reload(); }}
        />
      )}
    </DashboardShell>
  );
}
