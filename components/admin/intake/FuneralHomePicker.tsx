"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, X } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { LABEL } from "@/components/admin/ui/Field";
import { sameAddress } from "@/lib/address-key";
import type { Address } from "@/types/address";
import { optionRow } from "./option-row";
import type { FuneralAddress, FuneralHome } from "@/lib/funeral-homes";

type Snapshot = { homes: FuneralHome[]; recent: FuneralAddress[] };

type Props = {
  /** The order's delivery address (empty street when none yet). */
  address: Address;
  /** Fill the delivery address — the parent also switches the order to delivery. */
  onPick: (address: Address) => void;
};

/**
 * Funeral orders mostly go to the same few funeral homes. Lists the saved ones,
 * the addresses of past funeral orders not saved yet, and lets staff name the
 * address on this order so it is one tap next time.
 */
export default function FuneralHomePicker({ address, onPick }: Props) {
  const t = useTranslations("admin_intake");
  const [data, setData] = useState<Snapshot>({ homes: [], recent: [] });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/funeral-homes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Snapshot | null) => {
        if (!cancelled && d) setData(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function send(method: "POST" | "DELETE", body: unknown) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/funeral-homes", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as Snapshot);
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (name.trim().length < 2) return;
    if (await send("POST", { name: name.trim(), address })) setName("");
  }

  function remove(home: FuneralHome) {
    if (!window.confirm(t("funeral_home_remove_confirm", { name: home.name }))) return;
    void send("DELETE", { id: home.id });
  }

  const hasStreet = address.street1.trim().length >= 3 && address.city.trim().length >= 2 && /^\d{5}/.test(address.zip);
  const isSaved = data.homes.some((h) => sameAddress(h.address, address));

  return (
    <div className="space-y-3 rounded-xl border border-admin-line bg-admin-soft p-3">
      <div>
        <div className="text-[15px] font-medium text-ink">{t("funeral_homes_label")}</div>
        {data.homes.length === 0 && data.recent.length === 0 && (
          <p className="mt-1 text-[13px] text-mute-600">{t("funeral_homes_empty")}</p>
        )}
      </div>
      {data.homes.length > 0 && (
        <ul className="grid gap-2">
          {data.homes.map((h) => (
            <li key={h.id} className="flex items-center gap-2">
              <Place name={h.name} detail={`${h.address.street1}, ${h.address.city}`} selected={sameAddress(h.address, address)} onPick={() => onPick({ ...h.address })} />
              <button
                type="button"
                onClick={() => remove(h)}
                aria-label={t("funeral_home_remove", { name: h.name })}
                className="grid size-11 shrink-0 place-items-center rounded-full text-mute-500 transition-colors hover:bg-ink/5 hover:text-ink"
              >
                <X size={16} weight="bold" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {data.recent.length > 0 && (
        <div>
          <div className={LABEL}>{t("funeral_homes_recent")}</div>
          <ul className="grid gap-2">
            {data.recent.map((r) => (
              <li key={`${r.address.street1}|${r.address.zip}`} className="flex">
                <Place name={r.address.street1} detail={`${r.address.city}, ${r.address.state} ${r.address.zip}`} note={`×${r.orderCount}`}
                  selected={sameAddress(r.address, address)} onPick={() => onPick({ ...r.address })} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {hasStreet && !isSaved && (
        <div className="flex flex-wrap items-end gap-2">
          <Field label={t("funeral_home_name_placeholder")} value={name} onChange={(e) => setName(e.target.value)} className="flex-[1_1_12rem]" />
          <AdminButton type="button" disabled={busy || name.trim().length < 2} onClick={() => void save()}>{t("funeral_home_save")}</AdminButton>
        </div>
      )}
      {error && <p role="alert" className="text-[13px] text-admin-urgent-ink">{t("funeral_homes_error")}</p>}
    </div>
  );
}

function Place({ name, detail, note, selected, onPick }: { name: string; detail: string; note?: string; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={selected} className={optionRow(selected)}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium leading-tight text-ink [overflow-wrap:anywhere]">{name}</span>
        <span className="block text-[13px] text-mute-600 [overflow-wrap:anywhere]">{detail}</span>
      </span>
      {note && <span className="shrink-0 text-[13px] text-mute-600">{note}</span>}
      {selected && <Check size={16} weight="bold" aria-hidden className="shrink-0 text-ink" />}
    </button>
  );
}
