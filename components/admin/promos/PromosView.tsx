"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import Switch from "@/components/admin/ui/Switch";
import { money } from "@/components/admin/ui/money";
import { formatMoneyCents } from "@/lib/format";
import type { Promo, PromoListItem } from "@/lib/promo";
import PromoForm, { KIND_LABEL, type NewPromo } from "./PromoForm";

type Props = { initialPromos: PromoListItem[]; locale: "en" | "es" };

function describeValue(p: PromoListItem, locale: "en" | "es"): string {
  if (p.kind === "percent") return `${p.value}%`;
  if (p.kind === "fixed") return formatMoneyCents(p.value, locale);
  return KIND_LABEL.free_delivery[locale];
}

export default function PromosView({ initialPromos, locale }: Props) {
  const t = useTranslations("admin_promos");
  const [promos, setPromos] = useState(initialPromos);
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<{ code: string; active: boolean } | null>(null);
  // Only the newest list may be shown: an older one would undo what was just changed.
  const seqRef = useRef(0);
  const savingRef = useRef(new Set<string>());

  /** What was just saved is already on screen, so a list that doesn't come back is no news. */
  async function refresh() {
    const seq = ++seqRef.current;
    try {
      const res = await fetch("/api/admin/promos");
      if (!res.ok) return;
      const data = (await res.json()) as { promos?: PromoListItem[] };
      if (seq === seqRef.current && data.promos) setPromos(data.promos);
    } catch { /* see above */ }
  }

  async function create(body: NewPromo): Promise<"ok" | "duplicate" | "error"> {
    try {
      const res = await fetch("/api/admin/promos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => null)) as { promo?: Promo; errors?: { formErrors?: string[] } } | null;
      if (!res.ok) return data?.errors?.formErrors?.[0] === "duplicate_code" ? "duplicate" : "error";
      const made = data?.promo;
      if (made) setPromos((all) => [{ ...made, redemptionCount: 0, discountedCents: 0 }, ...all]);
      void refresh();
      return "ok";
    } catch {
      return "error";
    }
  }

  async function toggle(p: PromoListItem, active: boolean) {
    if (savingRef.current.has(p.id)) return;
    savingRef.current.add(p.id);
    setSaving(new Set(savingRef.current));
    setFailed(null);
    try {
      const res = await fetch(`/api/admin/promos/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setPromos((all) => all.map((x) => (x.id === p.id ? { ...x, active } : x)));
      void refresh();
    } catch {
      setFailed({ code: p.code, active: p.active });
    } finally {
      savingRef.current.delete(p.id);
      setSaving(new Set(savingRef.current));
    }
  }

  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <PageHeading title={t("title")} description={t("subtitle")} />

      <div className="mt-5 flex flex-col gap-4">
        <PromoForm locale={locale} onCreate={create} />

        {failed && <Notice>{t(failed.active ? "toggle_error_on" : "toggle_error_off", { code: failed.code })}</Notice>}

        <Card className={promos.length === 0 ? undefined : "@container p-0 sm:px-0"}>
          {promos.length === 0 ? <EmptyState>{t("empty")}</EmptyState> : (
            <table className="w-full text-[15px]">
              <thead>
                <tr className="border-b border-admin-line text-left text-[13px] text-mute-600 [&>th]:px-4 [&>th]:py-3 [&>th]:font-medium @3xl:[&>th]:px-5">
                  <th scope="col">{t("col_code")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_value")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_rules")}</th>
                  <th scope="col" className="hidden text-right @3xl:table-cell">{t("col_used")}</th>
                  <th scope="col" className="hidden text-right @3xl:table-cell">{t("col_discounted")}</th>
                  <th scope="col">{t("col_status")}</th>
                </tr>
              </thead>
              <tbody>
                {promos.map((p) => {
                  const value = describeValue(p, locale);
                  const rules = [
                    p.minSubtotalCents ? `${t("rule_min")} ${formatMoneyCents(p.minSubtotalCents, locale)}` : null,
                    p.maxRedemptions ? `${t("rule_max")} ${p.maxRedemptions}` : null,
                    p.firstOrderOnly ? t("rule_first_order") : null,
                  ].filter(Boolean).join(" · ");
                  return (
                    <tr key={p.id} className="border-b border-admin-line align-middle last:border-0 [&>td]:px-4 [&>td]:py-3 @3xl:[&>td]:px-5">
                      <td>
                        <div className="font-bold tracking-wide text-ink [overflow-wrap:anywhere]">{p.code}</div>
                        {p.note && <div className="text-[13px] text-mute-600 [overflow-wrap:anywhere]">{p.note}</div>}
                        {/* Narrow cards have no room for these four columns. */}
                        <div className="text-[13px] text-mute-600 @3xl:hidden">
                          {[value, rules, `${t("col_used")}: ${p.redemptionCount}`, `${t("col_discounted")}: ${money(p.discountedCents)}`].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td className="hidden whitespace-nowrap font-display text-xl @3xl:table-cell">{value}</td>
                      <td className="hidden text-mute-600 @3xl:table-cell">{rules || "–"}</td>
                      <td className="hidden text-right @3xl:table-cell">{p.redemptionCount}</td>
                      <td className="hidden whitespace-nowrap text-right font-display text-xl @3xl:table-cell">{money(p.discountedCents)}</td>
                      <td className="w-px whitespace-nowrap">
                        <Switch label={p.code} checked={p.active} busy={saving.has(p.id)} onChange={(next) => void toggle(p, next)}
                          onText={t("status_active")} offText={t("status_inactive")} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
