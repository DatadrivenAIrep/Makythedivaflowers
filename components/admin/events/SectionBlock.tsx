"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Trash } from "@phosphor-icons/react/dist/ssr";
import { TEXT_LIMITS, type EventSection } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import ItemCard from "./ItemCard";
import MoreMenu from "./MoreMenu";
import SavedField from "./SavedField";
import { PAGE_BUTTON } from "./styles";
import { useOneAtATime } from "./useOneAtATime";

type Props = { section: EventSection; first: boolean; last: boolean; isNew: boolean };

export default function SectionBlock({ section, first, last, isNew }: Props) {
  const t = useTranslations("admin_events");
  const { runOp, latestSheet } = useEventSheet();
  const headingId = useId();
  const [newItem, setNewItem] = useState<string | null>(null);
  const [adding, addOnce] = useOneAtATime();
  const pieces = section.items.reduce((n, i) => n + i.quantity, 0);
  const move = (direction: "up" | "down") => void runOp({ op: "section.move", id: section.id, direction });

  const add = () => addOnce(async () => {
    if ((await runOp({ op: "item.add", sectionId: section.id, name: t("new_item_name") })) !== "saved") return;
    const items = latestSheet().sections.find((s) => s.id === section.id)?.items;
    setNewItem(items?.at(-1)?.id ?? null);
  });

  function remove() {
    const ok = section.items.length === 0 ||
      window.confirm(t("confirm_delete_section", { name: section.name, count: section.items.length }));
    if (ok) void runOp({ op: "section.remove", id: section.id });
  }

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-2 flex items-center gap-2">
        <h2 id={headingId} className="sr-only">{section.name}</h2>
        <div className="flex min-w-0 flex-1 flex-wrap items-center">
          <SavedField quiet value={section.name} label={t("section_name", { name: section.name })} selectOnMount={isNew}
            className="-ml-3 w-full font-display text-[1.75rem]! tracking-tight" maxLength={TEXT_LIMITS.name}
            onSave={(name) => (name ? runOp({ op: "section.rename", id: section.id, name }) : false)} />
        </div>
        {pieces > 0 && <span className="shrink-0 text-[15px] text-mute-500">{t("items", { count: pieces })}</span>}
        <MoreMenu label={t("more_of", { name: section.name })} actions={[
          { label: t("move_up", { name: section.name }), text: t("up"), icon: <ArrowUp size={18} />, disabled: first, onSelect: () => move("up") },
          { label: t("move_down", { name: section.name }), text: t("down"), icon: <ArrowDown size={18} />, disabled: last, onSelect: () => move("down") },
          { label: t("delete_section", { name: section.name }), text: t("delete"), icon: <Trash size={18} />, danger: true, onSelect: remove },
        ]} />
      </div>
      <div className="flex flex-col gap-3">
        {section.items.map((item) => (
          <ItemCard key={item.id} item={item} isNew={item.id === newItem} />
        ))}
        <button type="button" onClick={() => void add()} disabled={adding} className={`${PAGE_BUTTON} self-start`}>{t("add_item")}</button>
      </div>
    </section>
  );
}
