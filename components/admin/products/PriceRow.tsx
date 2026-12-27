"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowCounterClockwise, PencilSimple } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field from "@/components/admin/ui/Field";
import { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import { money, readAmount } from "@/components/admin/ui/money";

type Props = {
  productId: string;
  productName: string;
  variantId: string;
  size: string;
  subtitle?: string;
  baseCents: number;
  /** The price set by hand; without it, the catalog's own is in use. */
  overrideCents?: number;
  onSaved: (cents: number | undefined) => void;
};

const ICON_BUTTON = "grid size-11 shrink-0 place-items-center rounded-full text-mute-600 transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-rouge";

/** One size of a product. Each keeps its own state, so saving one never closes another. */
export default function PriceRow({ productId, productName, variantId, size, subtitle, baseCents, overrideCents, onSaved }: Props) {
  const t = useTranslations("admin_products");
  const [typed, setTyped] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const working = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const editing = typed !== null;
  /** The control just used is about to go: the pencil takes the keyboard once it can. */
  const toPencil = useRef(false);

  const name = `${productName}, ${size}`;
  const activeCents = overrideCents ?? baseCents;

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);
  useEffect(() => {
    if (editing || busy || !toPencil.current) return;
    toPencil.current = false;
    editRef.current?.focus();
  }, [editing, busy, overrideCents]);

  async function send(method: "PUT" | "DELETE", body: object): Promise<boolean> {
    if (working.current) return false;
    working.current = true;
    setBusy(true); setOutcome(null);
    let ok = false;
    try {
      ok = (await fetch("/api/admin/product-prices", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })).ok;
    } catch { /* told below, like any other failure */ }
    working.current = false;
    setBusy(false);
    setOutcome(ok ? { ok, text: t("saved") } : { ok, text: t("price_error") });
    return ok;
  }

  async function save() {
    const cents = readAmount(typed ?? "");
    if (cents === null) { setInvalid(true); inputRef.current?.focus(); return; }
    if (!(await send("PUT", { productId, variantId, priceCents: cents }))) return;
    onSaved(cents);
    toPencil.current = true;
    setTyped(null);
  }

  async function reset() {
    if (!(await send("DELETE", { productId, variantId }))) return;
    toPencil.current = true;
    onSaved(undefined);
  }

  function edit(value: string | null) {
    toPencil.current = value === null;
    setTyped(value); setInvalid(false); setOutcome(null);
  }

  return (
    <li className="border-t border-admin-line px-4 py-2 sm:px-5">
      {editing ? (
        <form className="flex flex-wrap items-start gap-2 py-1" onSubmit={(e) => { e.preventDefault(); void save(); }}
          onKeyDown={(e) => { ignoreHeldEnter(e); if (e.key === "Escape" && !busy) edit(null); }}>
          <Field ref={inputRef} label={t("price_of", { size })} sign="$" inputMode="decimal" autoComplete="off" className="min-w-36 flex-1 basis-36"
            value={typed} readOnly={busy} error={invalid ? t("price_invalid") : undefined}
            onChange={(e) => { setTyped(e.target.value); setInvalid(false); setOutcome(null); }} />
          <div className="flex gap-2 pt-6">
            <AdminButton type="button" disabled={busy} aria-label={t("cancel_label", { name })} onClick={() => edit(null)}>{t("cancel")}</AdminButton>
            <AdminButton type="submit" variant="primary" disabled={busy} aria-label={t("save_label", { name })}>{busy ? t("saving") : t("save")}</AdminButton>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-x-2">
          <p className="min-w-0 flex-1 text-[15px] text-ink">
            {size}
            {subtitle && <span className="block text-sm text-mute-600">{subtitle}</span>}
          </p>
          <div className="text-right">
            <p className="font-display text-lg leading-tight text-ink">{money(activeCents)}</p>
            {overrideCents !== undefined && <p className="text-[13px] text-mute-600">{t("base_label", { price: money(baseCents) })}</p>}
          </div>
          <div className="-mr-2 flex">
            {overrideCents !== undefined && (
              <button type="button" disabled={busy} aria-label={t("reset", { name })} onClick={() => void reset()} className={ICON_BUTTON}>
                <ArrowCounterClockwise size={18} aria-hidden />
              </button>
            )}
            <button ref={editRef} type="button" disabled={busy} aria-label={t("edit_label", { name })} onClick={() => edit((activeCents / 100).toFixed(2))} className={ICON_BUTTON}>
              <PencilSimple size={18} aria-hidden />
            </button>
          </div>
        </div>
      )}
      <Result outcome={outcome} className="mb-1 mt-1" />
    </li>
  );
}
