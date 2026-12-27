"use client";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import Card from "@/components/admin/ui/Card";
import DayNav from "@/components/admin/ui/DayNav";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { TONE_FILL, differenceTone } from "@/components/admin/ui/status-tones";
import DashboardShell from "./DashboardShell";
import AmountRow from "./AmountRow";
import CashCollected, { type PaymentLine } from "./CashCollected";
import CashCount, { type CashForm } from "./CashCount";
import { addDaysStr, shopDateStr, SHOP_TZ } from "@/lib/tv-slots";
import {
  MONEY_METHODS, expectedCash, closeDifference, parseMoneyCents,
  type DaySummary,
} from "@/lib/cash-close";
import type { CashClose } from "@/lib/cash-close-storage"; // type only: that module is server-only

type Sales = {
  orders: number; subtotalCents: number; taxCents: number; tipCents: number;
  deliveryCents: number; discountCents: number; pendingCents: number;
};

type Data = {
  day: string;
  firstDay: string | null;
  payments: PaymentLine[];
  summary: DaySummary;
  close: CashClose | null;
  changeSinceCloseCents: number;
  previousFloatCents: number;
  sales: Sales;
  history: CashClose[];
};

/** Cents → what the field shows ("100" / "12.50"). */
function centsText(c: number) {
  return c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2);
}

const timeFmt = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

const dateTimeFmt = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone: SHOP_TZ, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** Full day label with only its first character capitalized ("Viernes, 16 de octubre de 2026"). */
const dayLabel = (day: string, locale: string) => {
  const s = new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${day}T12:00:00Z`));
  return s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
};

/** A past close's day, short ("vie, 25 dic"); the year only when it isn't this one. */
const shortDay = (day: string, locale: string, today: string) =>
  new Intl.DateTimeFormat(locale, {
    timeZone: "UTC", weekday: "short", day: "numeric", month: "short",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  }).format(new Date(`${day}T12:00:00Z`));

/** The address can hold anything; only a real day can be written or stepped from. */
const isDay = (s: string | null): s is string =>
  s !== null && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`));

type Form = CashForm & { reviewed: Set<string> };

function formFrom(d: Data): Form {
  const c = d.close;
  return {
    opening: centsText(c?.openingFloatCents ?? d.previousFloatCents),
    cashOut: c ? centsText(c.cashOutCents) : "",
    cashOutNote: c?.cashOutNote ?? "",
    counted: c ? centsText(c.countedCents) : "",
    floatLeft: c ? centsText(c.floatLeftCents) : null,
    note: c?.note ?? "",
    reviewed: new Set(c?.reviewed ?? []),
  };
}

/** Empty means 0 for the optional amounts; anything else must parse. */
const optionalCents = (text: string) => (text.trim() === "" ? 0 : parseMoneyCents(text));

export default function CashCloseView({ locale }: { locale: string }) {
  const t = useTranslations("admin_cash_close");
  const activeLocale = useLocale();
  const searchParams = useSearchParams();
  const dayParam = searchParams.get("day");

  const [data, setData] = useState<Data | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [savedAt, setSavedAt] = useState<{ day: string; time: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let live = true;
    setError(false);
    const qs = dayParam ? `?day=${encodeURIComponent(dayParam)}` : "";
    fetch(`/api/admin/cash-close${qs}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Data>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        if (!live) return;
        setData(d);
        setForm(formFrom(d));
      })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [dayParam, reloadKey]);

  const goToDay = useCallback((day: string) => {
    setSavedAt(null);
    setSaveError(false);
    // Not through the router: it would ask the server for the page, and offline that leaves the panel.
    window.history.replaceState(null, "", `/${locale}/admin/dashboard/cierre?day=${day}`);
  }, [locale]);

  // The URL changes before the response arrives: until the data is for the day
  // being asked for, show loading/error, never the previous day's form.
  const stale = data !== null && dayParam !== null && data.day !== dayParam;
  const today = shopDateStr(new Date());
  const day = isDay(dayParam) ? dayParam : data?.day ?? today;
  const screen = (children: React.ReactNode) => (
    <DashboardShell locale={locale}>
      <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
        <PageHeading title={t("title")} eyebrow={dayLabel(day, activeLocale)}
          actions={
            <DayNav prevLabel={t("prev_day")} nextLabel={t("next_day")} nextDisabled={day >= today}
              onPrev={() => goToDay(addDaysStr(day, -1))} onNext={() => goToDay(addDaysStr(day, 1))} />
          }
        />
        <div className="mt-6 space-y-5">{children}</div>
      </div>
    </DashboardShell>
  );
  if (error) return screen(<Notice>{t("load_error")}</Notice>);
  if (!data || !form || stale) return screen(<p role="status" className="text-[15px] text-mute-500">{t("loading")}</p>);

  const { summary } = data;
  const beforeLaunch = data.firstDay === null || data.day < data.firstDay;

  const opening = optionalCents(form.opening);
  const cashOut = optionalCents(form.cashOut);
  const counted = form.counted.trim() === "" ? null : parseMoneyCents(form.counted);
  const floatLeft = optionalCents(form.floatLeft ?? form.opening);
  const valid = opening !== null && cashOut !== null && counted !== null && floatLeft !== null;
  const expected = opening !== null && cashOut !== null
    ? expectedCash({ openingFloatCents: opening, cashInCents: summary.cashInCents, cashRefundsCents: summary.cashRefundsCents, cashOutCents: cashOut })
    : null;
  const difference = expected !== null && counted !== null ? closeDifference(counted, expected) : null;

  const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));
  function toggleReviewed(m: string) {
    const next = new Set(form!.reviewed);
    if (next.has(m)) next.delete(m);
    else next.add(m);
    set({ reviewed: next });
  }

  async function save() {
    if (!valid || !form) return;
    setSaving(true);
    setSaveError(false);
    try {
      const res = await fetch("/api/admin/cash-close", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          day: data!.day,
          openingFloatCents: opening,
          cashOutCents: cashOut,
          ...(form.cashOutNote.trim() ? { cashOutNote: form.cashOutNote.trim() } : {}),
          countedCents: counted,
          floatLeftCents: floatLeft,
          reviewed: MONEY_METHODS.filter((m) => form.reviewed.has(m)),
          ...(form.note.trim() ? { note: form.note.trim() } : {}),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { close: { updatedAt: string } };
      setSavedAt({ day: data!.day, time: timeFmt(body.close.updatedAt) });
      setReloadKey((k) => k + 1);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  const history = (
    <Card>
      <SectionTitle large title={t("history_title")} />
      {data.history.length === 0 ? (
        <div className="mt-3"><EmptyState>{t("history_empty")}</EmptyState></div>
      ) : (
        <ul className="mt-2 divide-y divide-admin-line">
          {data.history.map((h) => (
            <li key={h.day} className="flex flex-wrap items-center gap-x-3 py-1">
              <button type="button" onClick={() => goToDay(h.day)}
                className="min-h-11 text-[15px] font-medium text-ink underline decoration-ink/30 underline-offset-2 hover:decoration-ink">
                {shortDay(h.day, activeLocale, today)}
              </button>
              <span className="min-w-0 flex-1 text-[13px] text-mute-500">{h.actor} · {dateTimeFmt(h.updatedAt, activeLocale)}</span>
              <StatusTag tone={differenceTone(h.differenceCents)}>
                {money(h.differenceCents)}{h.differenceCents !== 0 && ` ${h.differenceCents < 0 ? t("short") : t("over")}`}
              </StatusTag>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  if (beforeLaunch) {
    return screen(
      <>
        <Card><EmptyState>{data.firstDay === null ? t("empty_none") : t("empty_before", { day: data.firstDay })}</EmptyState></Card>
        {history}
      </>,
    );
  }

  return screen(
    <>
      {data.close && data.changeSinceCloseCents !== 0 && (
        <p role="alert" className={`rounded-admin-card px-4 py-3 text-[15px] ${TONE_FILL.attention}`}>
          {t("changed_since_close", { amount: money(data.changeSinceCloseCents) })}
        </p>
      )}
      {/* Two columns on a computer. In one column the count comes right after the money it counts. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <div className="order-1">
            <CashCollected key={data.day} payments={data.payments} summary={summary} reviewed={form.reviewed} onToggleReviewed={toggleReviewed} timeOf={timeFmt} />
          </div>
          <div className="order-3">
            <Card>
              <SectionTitle large title={t("sales_title")} />
              <div className="mt-2">
                <AmountRow label={t("sales_orders")} value={String(data.sales.orders)} />
                <AmountRow label={t("sales_subtotal")} value={money(data.sales.subtotalCents)} />
                <AmountRow label={t("sales_tax")} value={money(data.sales.taxCents)} />
                <AmountRow label={t("sales_tips")} value={money(data.sales.tipCents)} />
                <AmountRow label={t("sales_delivery")} value={money(data.sales.deliveryCents)} />
                <AmountRow label={t("sales_discounts")} value={money(data.sales.discountCents)} />
                <AmountRow label={t("sales_pending")} value={money(data.sales.pendingCents)} />
              </div>
            </Card>
          </div>
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-5">
          <div className="order-2">
            <CashCount form={form} onChange={set} summary={summary} canSave={valid && !saving} onSave={() => void save()}
              amounts={{ opening, cashOut, counted, floatLeft, expected, difference }}
              savedTime={savedAt?.day === data.day ? savedAt.time : undefined} saveError={saveError} />
          </div>
          <div className="order-4">{history}</div>
        </div>
      </div>
    </>,
  );
}
