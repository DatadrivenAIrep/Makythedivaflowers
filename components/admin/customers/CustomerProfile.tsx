"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import OrderDetailDrawer from "@/components/admin/dashboard/OrderDetailDrawer";
import TaxExemptFields from "@/components/admin/TaxExemptFields";
import Notice from "@/components/admin/ui/Notice";
import StatBand from "@/components/admin/ui/StatBand";
import { money } from "@/components/admin/ui/money";
import type { CustomerProfileData } from "@/lib/customer-profile";
import type { PreferencesMap } from "@/lib/customer-dates-storage";
import { formatDate, localYmd } from "@/lib/format-datetime";
import type { Address } from "@/types/address";
import type { TaxExemption } from "@/types/tax-exempt";
import CustomerHeader from "./CustomerHeader";
import CustomerNotes from "./CustomerNotes";
import CustomerOrders from "./CustomerOrders";
import ImportantDates from "./ImportantDates";
import PreferenceChips from "./PreferenceChips";
import ProfileCard from "./ProfileCard";
import RecipientList from "./RecipientList";

type Props = { locale: string; initial: CustomerProfileData; suggestions: PreferencesMap };
type Block = "load" | "header" | "notes" | "exempt";
type Flags = Partial<Record<Block, boolean>>;

function addressText(a: Address): string {
  return `${a.street1}${a.street2 ? `, ${a.street2}` : ""}, ${a.city}, ${a.state} ${a.zip}`;
}

export default function CustomerProfile({ locale, initial, suggestions }: Props) {
  const t = useTranslations("admin_customers");
  const tx = useTranslations("admin_tax_exempt");
  const [data, setData] = useState<CustomerProfileData>(initial);
  const [notesDraft, setNotesDraft] = useState(initial.customer.notes ?? "");
  const [exemptDraft, setExemptDraft] = useState<TaxExemption>(initial.customer.taxExemption);
  const [certMissing, setCertMissing] = useState(false);
  const [saving, setSaving] = useState<Flags>({});
  const [saved, setSaved] = useState<Flags>({});
  /** Which blocks could not do their last job; each tells it in its own card. */
  const [failed, setFailed] = useState<Flags>({});
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);

  const { customer, metrics } = data;
  const url = `/api/admin/customers/${customer.id}`;
  const mark = (block: Block, bad: boolean) => setFailed((f) => ({ ...f, [block]: bad }));

  async function refresh() {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as CustomerProfileData);
      mark("load", false);
    } catch {
      mark("load", true);
    }
  }

  /** The saved customer; "refused" when the server said the data is wrong; null when it could not be saved. */
  async function patch(block: Block, body: Record<string, unknown>): Promise<CustomerProfileData["customer"] | "refused" | null> {
    try {
      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.status === 400 && block === "exempt") {
        mark(block, false);
        return "refused";
      }
      if (!res.ok) throw new Error(String(res.status));
      const next = ((await res.json()) as { customer: CustomerProfileData["customer"] }).customer;
      mark(block, false);
      return next;
    } catch {
      mark(block, true);
      return null;
    }
  }

  async function saveNotes() {
    setSaving((s) => ({ ...s, notes: true }));
    setSaved((s) => ({ ...s, notes: false }));
    const next = await patch("notes", { notes: notesDraft });
    if (next && next !== "refused") {
      setData((d) => ({ ...d, customer: next }));
      setSaved((s) => ({ ...s, notes: true }));
    }
    setSaving((s) => ({ ...s, notes: false }));
  }

  async function saveExempt() {
    setSaving((s) => ({ ...s, exempt: true }));
    setSaved((s) => ({ ...s, exempt: false }));
    setCertMissing(false);
    const next = await patch("exempt", { taxExemption: exemptDraft });
    if (next === "refused") setCertMissing(true);
    else if (next) {
      setData((d) => ({ ...d, customer: next }));
      setExemptDraft(next.taxExemption);
      setSaved((s) => ({ ...s, exempt: true }));
    }
    setSaving((s) => ({ ...s, exempt: false }));
  }

  /** Correcting the name on a record — the CRM used to file a web buyer under
   *  the name of whoever received the flowers. */
  async function rename(name: string): Promise<boolean> {
    const next = await patch("header", { name });
    if (!next || next === "refused") return false;
    setData((d) => ({ ...d, customer: next }));
    return true;
  }

  async function saveLocale(id: "en" | "es"): Promise<boolean> {
    if (!(await patch("header", { locale: id }))) return false;
    setData((d) => ({ ...d, customer: { ...d.customer, locale: id } }));
    return true;
  }

  async function mutateTag(method: "POST" | "DELETE", tag: string): Promise<boolean> {
    try {
      const res = await fetch(`${url}/tags`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { tags: string[] };
      setData((d) => ({ ...d, tags: body.tags }));
      mark("header", false);
      return true;
    } catch {
      mark("header", true);
      return false;
    }
  }

  const day = (iso: string | null) => (iso ? formatDate(iso, locale) : t("never"));

  return (
    <div className="mx-auto max-w-[1152px] pb-8">
      <Link href={`/${locale}/admin/customers`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-rouge underline-offset-2 hover:underline">
        <ArrowLeft size={16} weight="bold" aria-hidden /> {t("title")}
      </Link>

      <div className="mt-1 flex flex-col gap-4">
        {failed.load && <Notice action={<AdminButton onClick={() => void refresh()}>{t("retry")}</AdminButton>}>{t("error_load")}</Notice>}

        <CustomerHeader locale={locale} data={data} failed={Boolean(failed.header)} onRename={rename} onLocale={saveLocale} onTag={mutateTag} />

        <StatBand items={[
          { id: "ltv", label: t("metric_ltv"), value: money(metrics.ltvCents) },
          { id: "aov", label: t("metric_aov"), value: money(metrics.aovCents) },
          { id: "orders", label: t("metric_orders"), value: String(metrics.orderCount) },
          { id: "first_order", label: t("metric_first_order"), value: day(metrics.firstOrderAt), small: true },
          {
            id: "last_order", label: t("metric_last_order"), value: day(metrics.lastOrderAt), small: true,
            note: metrics.daysSinceLastOrder !== null ? t("days_ago", { days: metrics.daysSinceLastOrder }) : undefined,
          },
        ]} />

        {/* Read in this order on phones; on wide screens the second block becomes the right column. */}
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[auto_1fr]">
          <div className="flex min-w-0 flex-col gap-4">
            <ImportantDates
              customerId={customer.id}
              initial={data.dates}
              showPrefs={data.showDatePrefs}
              initialSuggestions={data.dateSuggestions ?? []}
              locale={locale}
              onOpenOrder={setOpenOrderId}
              onDatesChange={(dates) => setData((d) => ({ ...d, dates }))}
            />
            <RecipientList locale={locale} senderPhone={customer.phone} recipients={data.recipients ?? []} dates={data.dates} />
          </div>

          <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <CustomerNotes value={notesDraft} onChange={(v) => { setNotesDraft(v); setSaved((s) => ({ ...s, notes: false })); }}
              saving={Boolean(saving.notes)} saved={Boolean(saved.notes)} failed={Boolean(failed.notes)} onSave={() => void saveNotes()} />

            <PreferenceChips customerId={customer.id} initial={data.preferences} suggestions={suggestions} />

            <ProfileCard title={t("addresses")}>
              <dl className="space-y-2 text-[15px] text-ink [overflow-wrap:anywhere]">
                <div>
                  <dt className="text-[13px] text-mute-600">{t("buyer_address")}</dt>
                  <dd>{customer.buyerAddress ? addressText(customer.buyerAddress) : t("no_address")}</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-mute-600">{t("delivery_address")}</dt>
                  <dd>
                    {customer.lastAddress ? (
                      <a href={`https://maps.google.com/?q=${encodeURIComponent(addressText(customer.lastAddress))}`} target="_blank" rel="noreferrer"
                        className="inline-flex min-h-11 items-center underline decoration-ink/25 underline-offset-[3px] hover:decoration-ink">
                        {addressText(customer.lastAddress)}
                      </a>
                    ) : t("no_address")}
                  </dd>
                </div>
              </dl>
            </ProfileCard>

            <ProfileCard title={tx("title")} error={certMissing ? tx("cert_required") : failed.exempt && t("error_save")}>
              <TaxExemptFields value={exemptDraft} onChange={(v) => { setExemptDraft(v); setSaved((s) => ({ ...s, exempt: false })); setCertMissing(false); }} today={localYmd()} idPrefix="crm" />
              <div className="mt-3 flex items-center gap-3">
                <AdminButton variant="primary" disabled={saving.exempt} onClick={() => void saveExempt()}>{tx("save")}</AdminButton>
                <span role="status" className="text-sm font-medium text-admin-good-ink">{saved.exempt && tx("saved")}</span>
              </div>
            </ProfileCard>
          </div>

          <CustomerOrders orders={data.orders} locale={locale} onOpen={setOpenOrderId} />
        </div>
      </div>

      {openOrderId && (
        <OrderDetailDrawer
          orderId={openOrderId}
          onClose={() => setOpenOrderId(null)}
          onChanged={() => void refresh()}
        />
      )}
    </div>
  );
}
