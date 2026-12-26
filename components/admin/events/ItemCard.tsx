"use client";
import { useTranslations } from "next-intl";
import { Minus, Plus, Trash } from "@phosphor-icons/react/dist/ssr";
import { TEXT_LIMITS, type EventItem } from "@/lib/events";
import ChargesEditor from "./ChargesEditor";
import FileGallery from "./FileGallery";
import FileUploader from "./FileUploader";
import { useEventSheet } from "./EventSheetView";
import RecipeEditor from "./RecipeEditor";
import SavedField from "./SavedField";
import { useSavedValue } from "./useSavedValue";
import { BUTTON } from "./styles";

export default function ItemCard({ item, isNew }: { item: EventItem; isNew: boolean }) {
  const t = useTranslations("admin_events");
  const { sheet, files, runOp } = useEventSheet();
  const [quantity, commitQuantity] = useSavedValue(item.quantity, (next) =>
    runOp({ op: "item.update", id: item.id, quantity: next }),
  );
  const update = (patch: { name?: string; description?: string; instructions?: string }) =>
    runOp({ op: "item.update", id: item.id, ...patch });

  function typeQuantity(text: string) {
    const next = Number(text);
    if (!Number.isInteger(next) || next < 1 || next === quantity) return false;
    return commitQuantity(() => next);
  }

  function remove() {
    if (window.confirm(t("confirm_delete_item", { name: item.name }))) void runOp({ op: "item.remove", id: item.id });
  }

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-ink/15 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <SavedField value={item.name} label={t("item_name")} selectOnMount={isNew} className="flex-1 font-semibold"
          maxLength={TEXT_LIMITS.name}
          onSave={(name) => (name ? update({ name }) : false)} />
        <div className="flex items-center gap-1">
          <button type="button" aria-label={t("qty_less")} disabled={quantity <= 1} className={BUTTON}
            onClick={() => void commitQuantity((q) => Math.max(1, q - 1))}>
            <Minus size={16} weight="bold" />
          </button>
          <SavedField value={String(quantity)} label={t("item_quantity")} inputMode="numeric" className="w-16 text-center"
            onSave={typeQuantity} />
          <button type="button" aria-label={t("qty_more")} className={BUTTON} onClick={() => void commitQuantity((q) => q + 1)}>
            <Plus size={16} weight="bold" />
          </button>
        </div>
        <button type="button" aria-label={t("delete_item", { name: item.name })} className={BUTTON} onClick={remove}>
          <Trash size={16} />
        </button>
      </div>
      <RecipeEditor item={item} materials={sheet.materials} runOp={runOp} />
      <SavedField multiline value={item.description} label={t("description")} placeholder={t("description")}
        maxLength={TEXT_LIMITS.long}
        onSave={(description) => update({ description })} />
      <SavedField multiline value={item.instructions} label={t("instructions")} placeholder={t("instructions")}
        maxLength={TEXT_LIMITS.long}
        onSave={(instructions) => update({ instructions })} />
      <ChargesEditor item={item} runOp={runOp} />
      <FileGallery files={files.filter((f) => f.itemId === item.id)} />
      <FileUploader itemId={item.id} label={t("files_media")} ariaLabel={t("files_media_of", { name: item.name })} />
    </article>
  );
}
