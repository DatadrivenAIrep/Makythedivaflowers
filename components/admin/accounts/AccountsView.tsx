// components/admin/accounts/AccountsView.tsx
"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, MagnifyingGlass, Plus } from "@phosphor-icons/react/dist/ssr";
import { formatDate, formatDateOnly } from "@/lib/format-datetime";
import type { AccountListItem, AccountFilter } from "@/lib/house-account-storage";
import type { UpcomingSend } from "@/lib/house-account-sends";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Choices from "@/components/admin/ui/Choices";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import AccountStatusBadge from "./AccountStatusBadge";
import type { Outcome } from "@/components/admin/ui/Result";
import { sendOutcome } from "./send-outcome";
import type { ScheduledSend } from "@/types/house-account";
import UpcomingSends from "./UpcomingSends";
import NewAccountModal from "./NewAccountModal";

type Props = { locale: string; initialAccounts: AccountListItem[]; initialUpcoming: UpcomingSend[] };

const FILTERS: AccountFilter[] = ["all", "with_balance", "overdue", "paused"];

export default function AccountsView({ locale, initialAccounts, initialUpcoming }: Props) {
  const t = useTranslations("admin_accounts");
  const [accounts, setAccounts] = useState(initialAccounts);
  const [upcoming, setUpcoming] = useState(initialUpcoming);
  const [filter, setFilter] = useState<AccountFilter>("all");
  const [q, setQ] = useState("");
  /** What the list on screen answers to: an empty one means something else when it is filtered. */
  const [shown, setShown] = useState<{ filter: AccountFilter; q: string }>({ filter: "all", q: "" });
  /** What could not be loaded, so «try again» asks for that. */
  const [failed, setFailed] = useState<{ filter: AccountFilter; q: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const reqId = useRef(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  // State arrives a beat late: a second press in the same instant would send again.
  const inFlight = useRef(false);

  async function refresh(f: AccountFilter = filter, query: string = q) {
    const id = ++reqId.current;
    setFilter(f);
    try {
      const res = await fetch(`/api/admin/accounts?filter=${f}&q=${encodeURIComponent(query)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const d = (await res.json()) as { accounts: AccountListItem[]; upcoming: UpcomingSend[] };
      if (id !== reqId.current) return;
      setAccounts(d.accounts);
      setUpcoming(d.upcoming);
      setShown({ filter: f, q: query });
      setFailed(null);
    } catch {
      if (id !== reqId.current) return;
      setFilter(shown.filter); // the marked filter must match the list
      setFailed({ filter: f, q: query });
    }
  }

  async function sendAction(id: string, action: "sendNow" | "skip") {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setOutcome(null);
    try {
      const res = await fetch(`/api/admin/accounts/sends/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(action === "skip" ? { skip: true } : { sendNow: true }),
      });
      if (!res.ok) {
        // Cut off before our own server answered: it may have gone out.
        const cut = action === "sendNow" && res.status >= 500 && !((await res.json().catch(() => ({}))) as { error?: string }).error;
        setOutcome({ ok: false, text: t(cut ? "send_unknown" : "error_generic") });
      } else if (action === "skip") {
        setOutcome({ ok: true, text: t("send_status_skipped") });
      } else {
        const json = (await res.json().catch(() => ({}))) as { send?: ScheduledSend };
        setOutcome(sendOutcome(t, json.send));
      }
      await refresh();
    } catch {
      setOutcome({ ok: false, text: t(action === "sendNow" ? "send_unknown" : "error_generic") });
      if (action === "sendNow") await refresh();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const filtered = shown.filter !== "all" || shown.q.trim() !== "";
  const none = <span className="text-mute-500">—</span>;

  return (
    <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
      <Link href={`/${locale}/admin/dashboard`} className="mb-1 inline-flex min-h-11 items-center gap-1.5 text-[15px] text-rouge hover:underline">
        <ArrowLeft size={16} weight="bold" aria-hidden /> {t("back_to_dashboard")}
      </Link>
      <PageHeading wide title={t("title")} description={t("subtitle")}
        actions={<AdminButton variant="outline" icon={Plus} onClick={() => setCreating(true)}>{t("new_account")}</AdminButton>} />

      <div className="mt-5 flex flex-col gap-4">
        <UpcomingSends locale={locale} rows={upcoming} busy={busy} outcome={outcome} onAction={sendAction} />

        <div className="flex flex-wrap items-center gap-2.5">
          <Choices look="segmented" label={t("filter_label")} value={filter} onChange={(f) => void refresh(f)}
            options={FILTERS.map((f) => ({ id: f, label: t(`filter_${f}`) }))} />
          <div className="relative min-w-0 flex-[1_1_240px]">
            <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute-500" />
            <input type="search" value={q} placeholder={t("search_placeholder")} aria-label={t("search_placeholder")}
              onChange={(e) => {
                const v = e.target.value;
                setQ(v);
                if (debounce.current) clearTimeout(debounce.current);
                debounce.current = setTimeout(() => { void refresh(filter, v); }, 200);
              }}
              className="min-h-11 w-full rounded-full border border-ink/15 bg-white pl-11 pr-4 text-base text-ink placeholder:text-mute-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rouge sm:text-[15px]" />
          </div>
        </div>

        {failed && <Notice action={<AdminButton onClick={() => void refresh(failed.filter, failed.q)}>{t("retry")}</AdminButton>}>{t("list_stale")}</Notice>}

        <Card className={accounts.length === 0 ? undefined : "@container p-0 sm:px-0"}>
          {accounts.length === 0 ? <EmptyState>{t(filtered ? "no_match" : "empty")}</EmptyState> : (
            <table className="w-full text-[15px]">
              <thead>
                <tr className="border-b border-admin-line text-left text-[13px] text-mute-600 [&>th]:px-4 [&>th]:py-3 [&>th]:font-medium @3xl:[&>th]:px-5">
                  <th scope="col">{t("col_name")}</th>
                  <th scope="col" className="text-right">{t("col_balance")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_oldest")}</th>
                  <th scope="col" className="hidden @5xl:table-cell">{t("col_next_issue")}</th>
                  <th scope="col" className="hidden @5xl:table-cell">{t("col_last_payment")}</th>
                  <th scope="col" className="hidden @3xl:table-cell">{t("col_status")}</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => {
                  const overdue = a.overdue && <StatusTag tone="urgent">{t("overdue")}</StatusTag>;
                  const oldest = a.oldestOpen && `${a.oldestOpen.number} · ${formatDateOnly(a.oldestOpen.dueDate, locale)}`;
                  return (
                    <tr key={a.id} className="border-b border-admin-line align-top transition-colors last:border-0 hover:bg-admin-soft @3xl:align-middle [&>td]:px-4 [&>td]:py-2.5 @3xl:[&>td]:px-5">
                      <td>
                        <Link href={`/${locale}/admin/accounts/${a.id}`} className="inline-flex min-h-11 min-w-11 items-center font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink">{a.name}</Link>
                        {/* Narrow cards have no room for the other columns. */}
                        <div className="mb-1 flex flex-wrap gap-1.5 @3xl:hidden"><AccountStatusBadge status={a.status} />{overdue}</div>
                        <div className="text-[13px] text-mute-600 @5xl:hidden">
                          {oldest && <p className="@3xl:hidden">{oldest}</p>}
                          {a.status === "active" && <p>{t("col_next_issue")}: {formatDateOnly(a.nextIssueDate, locale)}</p>}
                          {a.lastPaymentAt && <p>{t("col_last_payment")}: {formatDate(a.lastPaymentAt, locale)}</p>}
                        </div>
                      </td>
                      <td className={`whitespace-nowrap text-right font-display text-lg leading-[44px] @3xl:text-xl @3xl:leading-normal ${a.balanceCents > 0 ? "text-ink" : "text-mute-600"}`}>{money(a.balanceCents)}</td>
                      <td className="hidden @3xl:table-cell">{oldest ? <span className="flex flex-wrap items-center gap-2">{oldest} {overdue}</span> : none}</td>
                      <td className="hidden whitespace-nowrap text-mute-600 @5xl:table-cell">{a.status === "active" ? formatDateOnly(a.nextIssueDate, locale) : none}</td>
                      <td className="hidden whitespace-nowrap text-mute-600 @5xl:table-cell">{a.lastPaymentAt ? formatDate(a.lastPaymentAt, locale) : none}</td>
                      <td className="hidden @3xl:table-cell"><AccountStatusBadge status={a.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {creating && <NewAccountModal locale={locale} onClose={() => setCreating(false)} />}
    </div>
  );
}
