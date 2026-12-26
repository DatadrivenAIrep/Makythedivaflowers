"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { formatDollars } from "@/lib/event-format";
import type { ChargeInput } from "@/lib/event-storage";
import { TEXT_LIMITS, findItem, type Charge, type EventItem } from "@/lib/events";
import type { SaveResult } from "./activity";
import SavedField from "./SavedField";
import { useOneAtATime } from "./useOneAtATime";
import { useSavedValue } from "./useSavedValue";
import type { OpInput } from "./useSheet";
import { BUTTON, FIELD, ICON_BUTTON } from "./styles";

type Props = { item: EventItem; runOp: (op: OpInput) => Promise<SaveResult>; autoFocus?: boolean };

/** Dollars with up to two decimals ("15", "$12.50", "12,5") as integer cents. */
function parseCents(text: string): number | null {
  const match = /^\$?\s*(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

const chargesOf = (item: EventItem): ChargeInput[] =>
  item.charges.map(({ label, amountCents, per }) => ({ label, amountCents, per }));

/** Where `charge` is now, or -1. Charges have no lasting id: equal ones are interchangeable. */
function locate(charges: ChargeInput[], charge: ChargeInput, index: number): number {
  const isIt = (c?: ChargeInput) =>
    c !== undefined && c.label === charge.label && c.amountCents === charge.amountCents && c.per === charge.per;
  return isIt(charges[index]) ? index : charges.findIndex(isIt);
}

export default function ChargesEditor({ item, runOp, autoFocus }: Props) {
  const t = useTranslations("admin_events");
  // Built when its turn to be sent comes, on the newest list: never on one that is already old.
  const [charges, commit] = useSavedValue(chargesOf(item), (_, change) =>
    runOp((sheet) => {
      const current = findItem(sheet, item.id);
      const base = current && chargesOf(current);
      const next = base && change(base);
      return next ? { op: "charges.set", itemId: item.id, base, charges: next } : null;
    }),
  );
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [per, setPer] = useState<Charge["per"]>("item");
  const [adding, addOnce] = useOneAtATime();
  const perOptions = [
    { value: "item", label: t("per_item") },
    { value: "once", label: t("per_once") },
  ];
  const cents = parseCents(amount);
  const ready = label.trim() !== "" && cents !== null;

  /** Null, so nothing is sent, when `charge` is no longer in the list. */
  const change = (index: number, charge: ChargeInput, patch: Partial<ChargeInput>) =>
    commit((previous) => {
      const at = locate(previous, charge, index);
      return at < 0 ? null : previous.map((c, i) => (i === at ? { ...c, ...patch } : c));
    });

  const remove = (index: number, charge: ChargeInput) =>
    commit((previous) => {
      const at = locate(previous, charge, index);
      return at < 0 ? null : previous.filter((_, i) => i !== at);
    });

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const charge = { label: label.trim(), amountCents: cents, per };
    void addOnce(async () => {
      // Cleared at once, to go on with the next charge; put back if the save fails.
      setLabel("");
      setAmount("");
      if ((await commit((previous) => [...previous, charge])) === "saved") return;
      setLabel((typed) => typed || label);
      setAmount((typed) => typed || amount);
    });
  }

  return (
    <div>
      <h4 className="mb-1 text-sm text-mute-500">{t("charges")}</h4>
      <ul>
        {charges.map((c, index) => (
          <li key={index} className="flex flex-wrap items-center gap-2 border-t border-mute-200">
            <SavedField quiet value={c.label} label={t("charge_label_of", { name: c.label })} className="-ml-3 flex-1 basis-32"
              maxLength={TEXT_LIMITS.name}
              onSave={(text, from) => (text ? change(index, { ...c, label: from }, { label: text }) : false)} />
            <SavedField quiet value={formatDollars(c.amountCents)} label={t("charge_amount_of", { name: c.label })} inputMode="decimal"
              className="w-24 text-right font-bold tabular-nums"
              onSave={(text, from) => {
                const next = parseCents(text);
                if (next === null || next === c.amountCents) return false;
                return change(index, { ...c, amountCents: parseCents(from) ?? c.amountCents }, { amountCents: next });
              }} />
            <SavedField quiet value={c.per} label={t("charge_per_of", { name: c.label })} options={perOptions}
              onSave={(value) => change(index, c, { per: value as Charge["per"] })} />
            <button type="button" aria-label={t("remove_named", { name: c.label })} className={`${ICON_BUTTON} -mr-3`}
              onClick={() => void remove(index, c)}>
              <X size={16} weight="bold" />
            </button>
          </li>
        ))}
      </ul>
      <form aria-label={t("add_charge_to", { name: item.name })} onSubmit={add} className="mt-1 flex flex-wrap gap-2">
        <input autoFocus={autoFocus} value={label} onChange={(e) => setLabel(e.target.value)} aria-label={t("charge_label")}
          placeholder={t("charge_label")} maxLength={TEXT_LIMITS.name} className={`${FIELD} flex-1 basis-32`} />
        <input value={amount} onChange={(e) => setAmount(e.target.value)} aria-label={t("charge_amount")}
          placeholder={t("charge_amount")} inputMode="decimal" className={`${FIELD} w-24`} />
        <select value={per} onChange={(e) => setPer(e.target.value as Charge["per"])} aria-label={t("charge_per")} className={FIELD}>
          {perOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <button type="submit" disabled={adding || !ready} className={BUTTON}>{t("add_charge")}</button>
      </form>
    </div>
  );
}
