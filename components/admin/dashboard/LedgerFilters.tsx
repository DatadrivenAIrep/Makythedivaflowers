"use client";
import { useEffect, useRef, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import Choices from "@/components/admin/ui/Choices";
import { FIELD } from "@/components/admin/ui/Field";
import FilterMenu from "@/components/admin/ui/FilterMenu";
import { cn } from "@/lib/cn";
import { localYmd } from "@/lib/format-datetime";
import AdminButton from "./AdminButton";

export type LedgerFilterValue = {
  q?: string;
  from?: string;
  to?: string;
  paymentStatus?: string[];
  fulfillmentStatus?: string[];
  source?: string[];
  fulfillmentMethod?: string[];
  /** Off by default: cancelled orders and unpaid web checkouts stay out of the
   *  list until the user asks for them. */
  showHidden?: boolean;
};

type Props = {
  value: LedgerFilterValue;
  onChange: (next: LedgerFilterValue) => void;
};

type Option = { id: string; labelKey: string };

const PAY_OPTIONS: Option[] = [
  { id: "pending", labelKey: "payment_status.pending" },
  { id: "paid", labelKey: "payment_status.paid" },
  { id: "refunded", labelKey: "payment_status.refunded" },
];

const FUL_OPTIONS: Option[] = [
  { id: "pending", labelKey: "fulfillment_status.pending" },
  { id: "preparing", labelKey: "fulfillment_status.preparing" },
  { id: "out-for-delivery", labelKey: "fulfillment_status.out-for-delivery" },
  { id: "delivered", labelKey: "fulfillment_status.delivered" },
  { id: "canceled", labelKey: "fulfillment_status.canceled" },
];

const SRC_OPTIONS: Option[] = [
  { id: "web", labelKey: "source_web" },
  { id: "walk-in", labelKey: "source_walk_in" },
  { id: "phone", labelKey: "source_phone" },
  { id: "whatsapp", labelKey: "source_whatsapp" },
  { id: "event", labelKey: "source_event" },
  { id: "funeral-home", labelKey: "source_funeral_home" },
];

const METHOD_OPTIONS: Option[] = [
  { id: "delivery", labelKey: "method_delivery" },
  { id: "pickup", labelKey: "method_pickup" },
];

function daysAgoISO(days: number): string {
  return new Date(Date.now() - days * 24 * 3600_000).toISOString();
}
function todayEndISO(): string {
  const d = new Date(); d.setHours(23, 59, 59, 999); return d.toISOString();
}

type PeriodId = "today" | "7d" | "30d" | "90d";
/** «Today» reaches 24 hours back. */
const PERIOD_DAYS: Record<PeriodId, number> = { today: 1, "7d": 7, "30d": 30, "90d": 90 };

/** Which period button a range comes from, or null when it isn't one of theirs. */
export function activePeriod(v: Pick<LedgerFilterValue, "from" | "to">, now: Date = new Date()): PeriodId | null {
  if (!v.from || !v.to) return null;
  const from = new Date(v.from), to = new Date(v.to);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || localYmd(to) !== localYmd(now)) return null;
  const days = Math.round((Date.parse(localYmd(to)) - Date.parse(localYmd(from))) / 86_400_000);
  // One day of slack: the clock change can push the start over midnight.
  const match = (Object.keys(PERIOD_DAYS) as PeriodId[]).find((id) => Math.abs(PERIOD_DAYS[id] - days) <= 1);
  return match ?? null;
}

const MENUS = [
  { key: "paymentStatus", label: "payment", options: PAY_OPTIONS },
  { key: "fulfillmentStatus", label: "fulfillment", options: FUL_OPTIONS },
  { key: "source", label: "source", options: SRC_OPTIONS },
  { key: "fulfillmentMethod", label: "delivery", options: METHOD_OPTIONS },
] as const;

export default function LedgerFilters({ value, onChange }: Props) {
  const t = useTranslations("admin_ledger");
  const to = useTranslations("admin_orders");
  // Source and method labels live in admin_ledger; payment/fulfillment reuse admin_orders.
  const optLabel = (o: Option) => (o.labelKey.includes(".") ? to(o.labelKey) : t(o.labelKey));

  // Which period it is depends on the day here, and the server may already be in tomorrow.
  const [inBrowser, setInBrowser] = useState(false);
  useEffect(() => { setInBrowser(true); }, []);

  function patch(p: Partial<LedgerFilterValue>) { onChange({ ...value, ...p }); }

  const anyOn = !!(value.q || value.from || value.to || MENUS.some((m) => value[m.key]));

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <DebouncedSearch
          value={value.q ?? ""}
          placeholder={t("search_placeholder")}
          onDebouncedChange={(q) => patch({ q: q || undefined })}
        />
        <Choices<PeriodId> look="segmented" label={t("date")} value={inBrowser ? activePeriod(value) : null}
          options={[{ id: "today", label: t("date_today") }, { id: "7d", label: "7d" }, { id: "30d", label: "30d" }, { id: "90d", label: "90d" }]}
          onChange={(id) => patch({ from: daysAgoISO(PERIOD_DAYS[id]), to: todayEndISO() })} />
      </div>
      <div className="relative flex flex-wrap items-center gap-2">
        {MENUS.map((m) => (
          <FilterMenu key={m.key} label={t(m.label)} selected={value[m.key]}
            options={m.options.map((o) => ({ id: o.id, label: optLabel(o) }))}
            onChange={(next) => patch({ [m.key]: next })}
            clearLabel={t("remove_filter", { label: t(m.label) })} />
        ))}
        {anyOn && <AdminButton variant="ghost" onClick={() => onChange({})}>{t("clear_filters")}</AdminButton>}
      </div>
    </div>
  );
}

function DebouncedSearch({ value, placeholder, onDebouncedChange }: {
  value: string;
  placeholder: string;
  onDebouncedChange: (q: string) => void;
}) {
  const [text, setText] = useState(value);
  const lastEmitted = useRef(value);

  // Sync external resets (e.g. "limpiar filtros") into the local input.
  useEffect(() => {
    if (value !== lastEmitted.current) { setText(value); lastEmitted.current = value; }
  }, [value]);

  useEffect(() => {
    if (text === lastEmitted.current) return;
    const t = setTimeout(() => { lastEmitted.current = text; onDebouncedChange(text); }, 350);
    return () => clearTimeout(t);
  }, [text, onDebouncedChange]);

  return (
    <div className="relative min-w-0 flex-1">
      <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute-500" />
      <input
        type="search"
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setText(e.target.value)}
        className={cn(FIELD, "min-h-12 text-ellipsis rounded-full bg-white pl-11 pr-4")}
      />
    </div>
  );
}
