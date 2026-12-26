"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Trash } from "@phosphor-icons/react/dist/ssr";
import type { EventSection } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import ItemCard from "./ItemCard";
import SavedField from "./SavedField";
import { BUTTON, CARD } from "./styles";

type Props = { section: EventSection; first: boolean; last: boolean; isNew: boolean };

export default function SectionBlock({ section, first, last, isNew }: Props) {
  const t = useTranslations("admin_events");
  const { runOp } = useEventSheet();
  const headingId = useId();
  // The pieces that existed when «+ Pieza» was tapped: the one missing from this is the new one.
  const [before, setBefore] = useState<Set<string> | null>(null);
  const move = (direction: "up" | "down") => void runOp({ op: "section.move", id: section.id, direction });

  function add() {
    setBefore(new Set(section.items.map((i) => i.id)));
    void runOp({ op: "item.add", sectionId: section.id, name: t("new_item_name") });
  }

  function remove() {
    const ok = section.items.length === 0 ||
      window.confirm(t("confirm_delete_section", { name: section.name, count: section.items.length }));
    if (ok) void runOp({ op: "section.remove", id: section.id });
  }

  return (
    <section aria-labelledby={headingId} className={`${CARD} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={headingId} className="sr-only">{section.name}</h2>
        <SavedField value={section.name} label={t("section_name", { name: section.name })} selectOnMount={isNew}
          className="flex-1 text-base font-semibold"
          onSave={(name) => (name ? runOp({ op: "section.rename", id: section.id, name }) : false)} />
        <button type="button" aria-label={t("move_up", { name: section.name })} disabled={first} className={BUTTON} onClick={() => move("up")}>
          <ArrowUp size={16} weight="bold" />
        </button>
        <button type="button" aria-label={t("move_down", { name: section.name })} disabled={last} className={BUTTON} onClick={() => move("down")}>
          <ArrowDown size={16} weight="bold" />
        </button>
        <button type="button" aria-label={t("delete_section", { name: section.name })} className={BUTTON} onClick={remove}>
          <Trash size={16} />
        </button>
      </div>
      {section.items.map((item) => (
        <ItemCard key={item.id} item={item} isNew={before !== null && !before.has(item.id)} />
      ))}
      <button type="button" onClick={add} className={`${BUTTON} self-start`}>{t("add_item")}</button>
    </section>
  );
}
