"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { TEXT_LIMITS } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import SavedField from "./SavedField";
import { BUTTON, FIELD, ICON_BUTTON } from "./styles";
import { useOneAtATime } from "./useOneAtATime";

const ROLES = ["bride", "groom", "mother", "father", "bridesmaid", "groomsman", "other"] as const;
const ROLE_LIST = "event-roles";

export default function PeopleList() {
  const t = useTranslations("admin_events");
  const { sheet, runOp } = useEventSheet();
  const [role, setRole] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [adding, addOnce] = useOneAtATime();

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    void addOnce(async () => {
      // Cleared at once, to go on with the next person; put back if the save fails.
      setRole("");
      setName("");
      setNote("");
      if ((await runOp({ op: "person.add", role: role.trim(), name: name.trim(), note: note.trim() })) === "saved") return;
      setRole((typed) => typed || role);
      setName((typed) => typed || name);
      setNote((typed) => typed || note);
    });
  }

  return (
    <section aria-label={t("people")}>
      <h2 className="mb-2 text-lg font-medium">{t("people")}</h2>
      <datalist id={ROLE_LIST}>
        {ROLES.map((r) => <option key={r} value={t(`role_${r}`)} />)}
      </datalist>
      <ul className="flex flex-col gap-2">
        {sheet.people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2">
            <SavedField value={p.role} label={t("role_of", { name: p.name })} list={ROLE_LIST} className="w-36" maxLength={TEXT_LIMITS.short}
              onSave={(next) => runOp({ op: "person.update", id: p.id, role: next })} />
            <SavedField value={p.name} label={t("name_of", { name: p.name })} className="flex-1 basis-40" maxLength={TEXT_LIMITS.name}
              onSave={(next) => (next ? runOp({ op: "person.update", id: p.id, name: next }) : false)} />
            <SavedField value={p.note} label={t("note_of", { name: p.name })} placeholder={t("person_note")} className="flex-1 basis-40"
              maxLength={TEXT_LIMITS.long}
              onSave={(next) => runOp({ op: "person.update", id: p.id, note: next })} />
            <button type="button" aria-label={t("remove_named", { name: p.name })} className={ICON_BUTTON}
              onClick={() => void runOp({ op: "person.remove", id: p.id })}>
              <X size={16} weight="bold" />
            </button>
          </li>
        ))}
      </ul>
      <form aria-label={t("add_person_form")} onSubmit={add} className="mt-2 flex flex-wrap gap-2">
        <input value={role} onChange={(e) => setRole(e.target.value)} list={ROLE_LIST} aria-label={t("person_role")}
          placeholder={t("person_role")} maxLength={TEXT_LIMITS.short} className={`${FIELD} w-36`} />
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label={t("person_name")}
          placeholder={t("person_name")} maxLength={TEXT_LIMITS.name} className={`${FIELD} flex-1 basis-40`} />
        <input value={note} onChange={(e) => setNote(e.target.value)} aria-label={t("person_note")}
          placeholder={t("person_note")} maxLength={TEXT_LIMITS.long} className={`${FIELD} flex-1 basis-40`} />
        <button type="submit" disabled={adding || !name.trim()} className={BUTTON}>{t("add_person")}</button>
      </form>
    </section>
  );
}
