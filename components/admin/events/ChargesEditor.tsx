"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import type { EventOp } from "@/lib/event-storage";
import type { Charge, EventItem } from "@/lib/events";
import SavedField from "./SavedField";
import { useSavedValue } from "./useSavedValue";
import { BUTTON, FIELD } from "./styles";

type Props = { item: EventItem; runOp: (op: EventOp) => Promise<boolean> };

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

/** Dollars with up to two decimals ("15", "$12.50", "12,5") as integer cents. */
function parseCents(text: string): number | null {
  const match = /^\$?\s*(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

export default function ChargesEditor({ item, runOp }: Props) {
  const t = useTranslations("admin_events");
  const [charges, commit] = useSavedValue(
    item.charges.map(({ label, amountCents, per }) => ({ label, amountCents, per })),
    (next) => runOp({ op: "charges.set", itemId: item.id, charges: next }),
  );
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [per, setPer] = useState<Charge["per"]>("item");
  const perOptions = [
    { value: "item", label: t("per_item") },
    { value: "once", label: t("per_once") },
  ];
  const cents = parseCents(amount);
  const ready = label.trim() !== "" && cents !== null;

  const change = (index: number, patch: Partial<Omit<Charge, "id">>) =>
    commit((previous) => previous.map((c, i) => (i === index ? { ...c, ...patch } : c)));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const charge = { label: label.trim(), amountCents: cents, per };
    // Cleared at once, so a second tap can't add the charge twice; put back if the save fails.
    setLabel("");
    setAmount("");
    if (await commit((previous) => [...previous, charge])) return;
    setLabel((typed) => typed || label);
    setAmount((typed) => typed || amount);
  }

  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold uppercase text-ink/60">{t("charges")}</h4>
      <ul className="flex flex-col gap-1">
        {charges.map((c, index) => (
          <li key={index} className="flex flex-wrap items-center gap-2">
            <SavedField value={c.label} label={t("charge_label_of", { name: c.label })} className="flex-1"
              onSave={(text) => (text ? change(index, { label: text }) : false)} />
            <SavedField value={dollars(c.amountCents)} label={t("charge_amount_of", { name: c.label })} inputMode="decimal"
              className="w-24 text-right"
              onSave={(text) => {
                const next = parseCents(text);
                return next === null || next === c.amountCents ? false : change(index, { amountCents: next });
              }} />
            <SavedField value={c.per} label={t("charge_per_of", { name: c.label })} options={perOptions}
              onSave={(value) => change(index, { per: value as Charge["per"] })} />
            <button type="button" aria-label={t("remove_named", { name: c.label })} className={BUTTON}
              onClick={() => void commit((previous) => previous.filter((_, i) => i !== index))}>
              <X size={16} weight="bold" />
            </button>
          </li>
        ))}
      </ul>
      <form aria-label={t("add_charge_to", { name: item.name })} onSubmit={(e) => void add(e)} className="mt-2 flex flex-wrap gap-2">
        <input value={label} onChange={(e) => setLabel(e.target.value)} aria-label={t("charge_label")}
          placeholder={t("charge_label")} className={`${FIELD} flex-1`} />
        <input value={amount} onChange={(e) => setAmount(e.target.value)} aria-label={t("charge_amount")}
          placeholder={t("charge_amount")} inputMode="decimal" className={`${FIELD} w-24`} />
        <select value={per} onChange={(e) => setPer(e.target.value as Charge["per"])} aria-label={t("charge_per")} className={FIELD}>
          {perOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button type="submit" disabled={!ready} className={BUTTON}>{t("add_charge")}</button>
      </form>
    </div>
  );
}
