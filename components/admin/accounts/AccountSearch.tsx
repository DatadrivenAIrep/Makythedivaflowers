"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { FIELD } from "@/components/admin/ui/Field";

export type AccountHit = { id: string; name: string };
type Props = { value: AccountHit | null; onSelect: (a: AccountHit | null) => void; autoFocus?: boolean };

export default function AccountSearch({ value, onSelect, autoFocus }: Props) {
  const t = useTranslations("admin_accounts");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<AccountHit[]>([]);

  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return; }
    let cancelled = false;
    const h = setTimeout(async () => {
      const res = await fetch(`/api/admin/accounts/search?q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
      if (!res.ok || cancelled) return;
      const d = (await res.json()) as { accounts: AccountHit[] };
      if (!cancelled) setHits(d.accounts);
    }, 200);
    return () => { cancelled = true; clearTimeout(h); };
  }, [q]);

  if (value) {
    return (
      <div className="inline-flex max-w-full items-center gap-1 rounded-full bg-ink pl-4 text-[15px] font-medium text-white">
        <span className="min-w-0 [overflow-wrap:anywhere]">{value.name}</span>
        <button type="button" aria-label={t("remove")} onClick={() => onSelect(null)} className="grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15"><X size={16} weight="bold" aria-hidden /></button>
      </div>
    );
  }
  return (
    <div>
      <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("account_search_placeholder")}
        aria-label={t("account_search_placeholder")} className={FIELD} />
      {q.trim().length >= 2 && (
        <ul className="mt-1 divide-y divide-admin-line overflow-hidden rounded-xl border border-ink/15 bg-white text-[15px]">
          {hits.length === 0 && <li className="px-3 py-2 text-mute-600">{t("account_no_results")}</li>}
          {hits.map((h) => (
            <li key={h.id}>
              <button type="button" onClick={() => { onSelect(h); setQ(""); }} className="min-h-11 w-full px-3 text-left hover:bg-admin-neutral">{h.name}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
