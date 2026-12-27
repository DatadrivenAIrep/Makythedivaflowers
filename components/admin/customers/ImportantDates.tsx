"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CreditCard, Star, X } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import DaysBox from "@/components/admin/ui/DaysBox";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import { formatMonthDay } from "@/lib/customer-dates";
import type { ImportantDate } from "@/lib/customer-dates-storage";
import type { AccountDate } from "@/lib/account-dates";
import { FLOWERS } from "@/lib/date-preference-options";
import { PreferencePicker, type PickerValue } from "@/components/dates/PreferencePicker";
import type { Locale } from "@/types/locale";
import type { DateSuggestion } from "@/lib/date-suggestions";
import DateAddForm, { type NewDate } from "./DateAddForm";
import ProfileCard from "./ProfileCard";
import { DATE_ICONS } from "./date-icons";

type Props = {
  customerId: string;
  initial: Array<ImportantDate | AccountDate>;
  /** Date rewards flag: shows origin, likes and avoid, and lets staff edit them. */
  showPrefs?: boolean;
  locale: string;
  /** Yearly patterns found in the order history (lib/date-suggestions). */
  initialSuggestions?: DateSuggestion[];
  /** Lets the profile keep other sections (e.g. the recipients list) in sync. */
  onDatesChange?: (dates: AccountDate[]) => void;
  /** Opens the order a card-read date came from. */
  onOpenOrder?: (orderId: string) => void;
};

/** Age (or years together) at the next occurrence: its year minus the year read from the card. */
function age(d: ImportantDate): number {
  return Number(d.next.date.slice(0, 4)) - (d.year as number);
}

const EMPTY_PREFS: PickerValue = { flowers: [], colors: [], avoid: [] };

export default function ImportantDates({ customerId, initial, locale, initialSuggestions = [], onDatesChange, showPrefs = false, onOpenOrder }: Props) {
  const t = useTranslations("admin_customers");
  const tp = useTranslations("date_prefs");
  const tc = useTranslations("card_dates");
  const [dates, setDatesState] = useState<ImportantDate[]>(initial);
  // Server lists after add/remove carry no likes; keep what we know by date id.
  const [prefs, setPrefs] = useState<Record<string, PickerValue>>(() => {
    const m: Record<string, PickerValue> = {};
    for (const d of initial) if ("prefs" in d) m[d.id] = d.prefs;
    return m;
  });
  const [editing, setEditing] = useState<{ id: string; value: PickerValue } | null>(null);
  const [suggestions, setSuggestions] = useState<DateSuggestion[]>(initialSuggestions);
  function setDates(next: ImportantDate[]) {
    setDatesState(next);
    onDatesChange?.(next.map((d) => ({ ...d, prefs: prefs[d.id] ?? EMPTY_PREFS })));
  }
  /** What could not be saved, so it is told next to it: the form, a date's id or a suggestion's key. */
  const [error, setError] = useState<string | null>(null);
  const failure = <Notice>{t("error_save")}</Notice>;

  async function add(d: NewDate): Promise<boolean> {
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/dates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(d),
      });
      if (!res.ok) throw new Error(String(res.status));
      setDates(((await res.json()) as { dates: ImportantDate[] }).dates);
      setError(null);
      return true;
    } catch {
      setError("form");
      return false;
    }
  }

  async function resolveSuggestion(key: string, choice: "birthday" | "anniversary" | "dismiss") {
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/date-suggestions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(choice === "dismiss" ? { action: "dismiss", key } : { action: "save", key, kind: choice }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const out = (await res.json()) as { dates: ImportantDate[]; dateSuggestions: DateSuggestion[] };
      setDates(out.dates);
      setSuggestions(out.dateSuggestions);
      setError(null);
    } catch {
      setError(key);
    }
  }

  async function savePrefs() {
    if (!editing) return;
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/dates/${editing.id}/preferences`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing.value),
      });
      if (!res.ok) throw new Error(String(res.status));
      const out = (await res.json()) as { prefs: PickerValue };
      setPrefs((p) => ({ ...p, [editing.id]: out.prefs }));
      setEditing(null);
      setError(null);
    } catch {
      setError(editing.id);
    }
  }

  function codeLabel(c: string): string {
    return (FLOWERS as readonly string[]).includes(c) ? tp(`flowers.${c}`) : tp(`avoid.${c}`);
  }

  async function remove(id: string) {
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/dates`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setDates(((await res.json()) as { dates: ImportantDate[] }).dates);
      setError(null);
    } catch {
      setError(id);
    }
  }

  return (
    <ProfileCard title={t("dates_section")}>
      {dates.length === 0 ? <EmptyState>{t("no_dates")}</EmptyState> : (
        <ul className="-my-1 divide-y divide-admin-line">
          {dates.map((d) => {
            const Icon = DATE_ICONS[d.kind];
            const kind = t(`date_kind_${d.kind}`);
            const p = prefs[d.id] ?? EMPTY_PREFS;
            const likes = [
              ...p.flowers.map((c) => tp(`flowers.${c}`)),
              ...p.colors.map((c) => tp(`colors.${c}`)),
            ];
            const chip = d.sourceOrderNumber
              ? t("date_source_card", { number: d.sourceOrderNumber })
              : t("date_source_card_nonumber");
            return (
              <li key={d.id} className="py-2.5 text-[15px]">
                <div className="flex items-center gap-3">
                  <DaysBox days={d.next.daysUntil} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5">
                      <Icon size={18} aria-hidden className="shrink-0 text-rouge" />
                      <span className="font-bold text-ink">{kind}</span>
                      {d.label && <span className="text-ink [overflow-wrap:anywhere]">· {d.label}</span>}
                      {d.source === "card" && d.relationship && <span className="text-ink">· {tc(`relationship.${d.relationship}`)}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-sm text-mute-600">
                      <span>
                        {formatMonthDay(d.month, d.day, locale)}
                        {d.year ? ` · ${d.year}` : ""}
                        {d.source === "card" && d.year
                          ? ` · ${(d.kind === "birthday" ? t("card_turns", { n: age(d) }) : t("card_years", { n: age(d) }))}`
                          : ""}
                      </span>
                      {showPrefs && d.source !== "card" && (
                        <span className="rounded-full bg-admin-neutral px-2 text-[13px] text-admin-neutral-ink">
                          {d.source === "customer" ? t("date_source_customer") : t("date_source_panel")}
                        </span>
                      )}
                      {d.source === "card" && (d.sourceOrderId && onOpenOrder ? (
                        <button type="button" onClick={() => onOpenOrder(d.sourceOrderId as string)}
                          className="inline-flex min-h-11 items-center gap-1 font-medium text-rouge underline-offset-2 hover:underline">
                          <CreditCard size={16} aria-hidden /> <span>{chip}</span>
                        </button>
                      ) : <span className="rounded-full bg-admin-neutral px-2 text-[13px] text-admin-neutral-ink">{chip}</span>)}
                    </div>
                  </div>
                  <button type="button" aria-label={t("remove_item", { name: [kind, d.label].filter(Boolean).join(" · ") })} onClick={() => void remove(d.id)}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-mute-600 hover:bg-admin-neutral hover:text-ink focus-visible:outline-2 focus-visible:outline-rouge">
                    <X size={16} weight="bold" aria-hidden />
                  </button>
                </div>
                {showPrefs && (
                  <div className="flex flex-wrap items-center gap-x-3 pl-14 text-sm">
                    {likes.length > 0 && <span className="text-mute-600">{likes.join(", ")}</span>}
                    {p.avoid.length > 0 && (
                      <span className="font-bold text-admin-attention-ink">
                        {t("date_prefs_avoid", { items: p.avoid.map(codeLabel).join(", ") })}
                      </span>
                    )}
                    <button type="button" onClick={() => setEditing({ id: d.id, value: p })} className="min-h-11 font-medium text-rouge underline-offset-2 hover:underline">
                      {t("date_prefs_edit")}
                    </button>
                  </div>
                )}
                {error === d.id && editing?.id !== d.id && <div className="mt-2">{failure}</div>}
                {showPrefs && editing?.id === d.id && (
                  // The picker is the public site's own; here its buttons only grow to a finger's size.
                  <div className="mt-2 rounded-xl border border-admin-line bg-admin-soft p-3 [&_[aria-pressed]]:min-h-11">
                    <PreferencePicker
                      value={editing.value}
                      onChange={(value) => setEditing({ id: d.id, value })}
                      locale={locale as Locale}
                    />
                    {error === d.id && <div className="mt-4">{failure}</div>}
                    <div className="mt-4 flex gap-2">
                      <AdminButton variant="primary" onClick={() => void savePrefs()}>{t("date_prefs_save")}</AdminButton>
                      <AdminButton onClick={() => setEditing(null)}>{t("date_prefs_cancel")}</AdminButton>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {suggestions.length > 0 && (
        <div className="mt-4 rounded-xl bg-admin-brand px-4 py-3">
          <h3 className="text-sm font-bold text-admin-brand-ink">{t("date_suggestions_title")}</h3>
          <ul className="divide-y divide-rouge/15">
            {suggestions.map((s) => (
              <li key={s.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-[15px]">
                <span className="flex min-w-0 flex-[1_1_240px] items-center gap-2 text-ink">
                  <Star size={16} weight="fill" aria-hidden className="shrink-0 text-rouge" />
                  <span>
                    {t("date_suggestion_text", {
                      name: s.recipientName,
                      date: formatMonthDay(s.month, s.day, locale),
                      years: s.years.join(", "),
                    })}
                  </span>
                </span>
                <span className="flex flex-wrap gap-2">
                  <AdminButton onClick={() => void resolveSuggestion(s.key, "birthday")}>{t("date_suggestion_birthday")}</AdminButton>
                  <AdminButton onClick={() => void resolveSuggestion(s.key, "anniversary")}>{t("date_suggestion_anniversary")}</AdminButton>
                  <AdminButton variant="ghost" onClick={() => void resolveSuggestion(s.key, "dismiss")}>{t("date_suggestion_dismiss")}</AdminButton>
                </span>
                {error === s.key && <div className="w-full">{failure}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4 border-t border-admin-line pt-4">
        {error === "form" && <div className="mb-3">{failure}</div>}
        <DateAddForm locale={locale} onAdd={add} />
      </div>
    </ProfileCard>
  );
}
