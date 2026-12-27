"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus, Trash } from "@phosphor-icons/react/dist/ssr";
import { TEXT_LIMITS, type EventItem } from "@/lib/events";
import ChargesEditor from "./ChargesEditor";
import FileGallery from "./FileGallery";
import FileUploader from "./FileUploader";
import { useEventSheet } from "./EventSheetView";
import MoreMenu from "./MoreMenu";
import RecipeEditor from "./RecipeEditor";
import SavedField from "./SavedField";
import { useSavedValue } from "./useSavedValue";
import { ICON_BUTTON, TEXT_BUTTON } from "./styles";

type Extra = "description" | "instructions" | "charges";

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

  // Empty parts wait behind a "+ …" button. One that was in use stays, even if it is emptied.
  const [extras, setExtras] = useState<Partial<Record<Extra, "added" | "used">>>({});
  const filled = { description: item.description !== "", instructions: item.instructions !== "", charges: item.charges.length > 0 };
  const shows = (extra: Extra) => filled[extra] || extras[extra] !== undefined;
  const keep = (extra: Extra) => () => setExtras((e) => (e[extra] ? e : { ...e, [extra]: "used" }));
  const adder = (extra: Extra) => !shows(extra) && (
    <button type="button" className={`${TEXT_BUTTON} text-mute-500!`} onClick={() => setExtras((e) => ({ ...e, [extra]: "added" }))}>
      {t(`add_${extra}`)}
    </button>
  );

  const own = files.filter((f) => f.itemId === item.id);
  const cover = own.find((f) => f.kind === "photo");

  return (
    <article aria-label={item.name} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-admin-card border border-admin-line bg-white shadow-admin-card p-4 sm:grid-cols-[9.25rem_minmax(0,1fr)] sm:grid-rows-[auto_1fr] sm:gap-x-6 sm:p-5">
      <div className="flex flex-col gap-2 sm:row-span-2">
        {cover && <FileGallery arch files={[cover]} />}
        {/* One uploader for both looks: a second one would cancel what the first is still sending. */}
        <FileUploader itemId={item.id} label={t("files_media")} ariaLabel={t("files_media_of", { name: item.name })} arch={!cover} />
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div className="-ml-3 flex min-w-0 flex-1 basis-40 flex-wrap items-center">
            <SavedField quiet value={item.name} label={t("item_name")} selectOnMount={isNew} className="w-full text-xl! font-medium"
              maxLength={TEXT_LIMITS.name}
              onSave={(name) => (name ? update({ name }) : false)} />
          </div>
          <div className="flex items-center rounded-full bg-mute-100">
            <button type="button" aria-label={t("qty_less")} disabled={quantity <= 1} className={ICON_BUTTON}
              onClick={() => void commitQuantity((q) => Math.max(1, q - 1))}>
              <Minus size={16} weight="bold" />
            </button>
            <SavedField quiet value={String(quantity)} label={t("item_quantity")} inputMode="numeric"
              className="w-12 px-0! text-center text-lg! font-bold tabular-nums" onSave={typeQuantity} />
            <button type="button" aria-label={t("qty_more")} className={ICON_BUTTON} onClick={() => void commitQuantity((q) => q + 1)}>
              <Plus size={16} weight="bold" />
            </button>
          </div>
          <MoreMenu label={t("more_of", { name: item.name })} actions={[
            { label: t("delete_item", { name: item.name }), text: t("delete"), icon: <Trash size={18} />, danger: true, onSelect: remove },
          ]} />
        </div>
        {shows("description") && (
          <div className="-mx-3 -mt-2 flex flex-wrap" onFocus={keep("description")}>
            <SavedField quiet multiline value={item.description} label={t("description")} placeholder={t("description")}
              selectOnMount={extras.description === "added"} maxLength={TEXT_LIMITS.long} className="w-full text-mute-700"
              onSave={(description) => update({ description })} />
          </div>
        )}
      </div>
      {/* On a phone the recipe needs the photo's width too. */}
      <div className="col-span-2 flex min-w-0 flex-col gap-3 sm:col-span-1 sm:col-start-2">
        <RecipeEditor item={item} materials={sheet.materials} runOp={runOp}>
          {adder("description")}
          {adder("instructions")}
          {adder("charges")}
        </RecipeEditor>
        {shows("instructions") && (
          <div className="flex flex-wrap" onFocus={keep("instructions")}>
            <h4 className="basis-full text-sm text-mute-500">{t("instructions")}</h4>
            <SavedField quiet multiline value={item.instructions} label={t("instructions")} placeholder={t("instructions")}
              selectOnMount={extras.instructions === "added"} maxLength={TEXT_LIMITS.long} className="-ml-3 w-[calc(100%+1.5rem)]"
              onSave={(instructions) => update({ instructions })} />
          </div>
        )}
        {shows("charges") && <div onFocus={keep("charges")}><ChargesEditor item={item} runOp={runOp} autoFocus={extras.charges === "added"} /></div>}
        <FileGallery files={own.filter((f) => f !== cover)} />
      </div>
    </article>
  );
}
