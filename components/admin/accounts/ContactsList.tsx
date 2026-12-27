"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import { MagnifyingGlass, Plus } from "@phosphor-icons/react/dist/ssr";
import Avatar from "@/components/admin/ui/Avatar";
import EmptyState from "@/components/admin/ui/EmptyState";
import { FIELD } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import type { Customer } from "@/lib/customer-storage";

type Props = { locale: string; accountId: string; contacts: Customer[]; busy: boolean; onChanged: () => void };
type Hit = { id: string; name: string; phone: string };

export default function ContactsList({ locale, accountId, contacts, busy, onChanged }: Props) {
  const t = useTranslations("admin_accounts");
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  /** null while there is no answer yet: only an answer can say «no results». */
  const [hits, setHits] = useState<Hit[] | "failed" | null>(null);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHits(null);
    if (!adding || q.trim().length < 2) return;
    let cancelled = false;
    const h = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(q.trim())}&limit=8`, { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const d = (await res.json()) as { customers: Hit[] };
        if (!cancelled) setHits(d.customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone })));
      } catch {
        if (!cancelled) setHits("failed");
      }
    }, 200);
    return () => { cancelled = true; clearTimeout(h); };
  }, [q, adding]);

  async function link(customerId: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    try {
      const res = await fetch(`/api/admin/accounts/${accountId}/contacts`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ customerId }),
      });
      if (res.status === 409) { setError(t("contact_taken")); return; }
      if (!res.ok) { setError(t("error_generic")); return; }
      setAdding(false); setQ(""); onChanged();
    } catch {
      setError(t("error_generic"));
    } finally {
      inFlight.current = false;
    }
  }
  async function unlink(customerId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/admin/accounts/${accountId}/contacts`, {
        method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ customerId }),
      });
      if (!res.ok) { setError(t("error_generic")); return; }
    } catch {
      setError(t("error_generic"));
      return;
    }
    onChanged();
  }

  return (
    <div>
      {contacts.length === 0 ? <EmptyState>{t("contacts_empty")}</EmptyState> : (
        <ul className="divide-y divide-admin-line text-[15px]">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2">
              <Avatar name={c.name} />
              <div className="min-w-0 flex-1">
                <Link href={`/${locale}/admin/customers/${c.id}`} className="-mb-2.5 inline-flex min-h-11 min-w-11 items-center font-bold text-ink underline decoration-ink/25 underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink">{c.name}</Link>
                <span className="block text-[13px] text-mute-600">{c.phone}</span>
              </div>
              <AdminButton variant="ghost" disabled={busy} aria-label={`${t("remove")} ${c.name}`} onClick={() => void unlink(c.id)}>{t("remove")}</AdminButton>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <div className="mt-3 max-w-lg">
          <div className="relative">
            <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute-500" />
            <input autoFocus type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("contact_search_placeholder")} aria-label={t("contact_search_placeholder")} className={`${FIELD} pl-10`} />
          </div>
          {hits === "failed" && <div className="mt-2"><Notice>{t("search_error")}</Notice></div>}
          {Array.isArray(hits) && (
            <ul className="mt-2 divide-y divide-admin-line overflow-hidden rounded-xl border border-admin-line bg-white text-[15px]">
              {hits.length === 0 && <li className="px-3 py-2.5 text-mute-600">{t("contact_no_results")}</li>}
              {hits.map((h) => (
                <li key={h.id}>
                  <button type="button" onClick={() => void link(h.id)} className="flex min-h-11 w-full flex-wrap items-center gap-x-3 px-3 py-2 text-left hover:bg-admin-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rouge">
                    <span className="font-bold [overflow-wrap:anywhere]">{h.name}</span><span className="text-mute-600">{h.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-2"><AdminButton onClick={() => { setAdding(false); setQ(""); setError(null); }}>{t("cancel")}</AdminButton></div>
        </div>
      ) : (
        <div className="mt-3"><AdminButton icon={Plus} disabled={busy} onClick={() => setAdding(true)}>{t("add_contact")}</AdminButton></div>
      )}
      {error && <div className="mt-3"><Notice>{error}</Notice></div>}
    </div>
  );
}
