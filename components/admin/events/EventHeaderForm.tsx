"use client";
import { useTranslations } from "next-intl";
import type { EventHeaderPatch } from "@/lib/event-storage";
import { TEXT_LIMITS, type EventType } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import SavedField from "./SavedField";
import { CARD } from "./styles";

type TextKey = "venue" | "venueAddress" | "contactName" | "contactPhone" | "contactEmail";

function Labeled({ label, wide = false, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}>
      <span aria-hidden className="text-xs text-ink/60">{label}</span>
      {children}
    </div>
  );
}

export default function EventHeaderForm() {
  const t = useTranslations("admin_events");
  const { sheet, patchHeader } = useEventSheet();

  function text(key: TextKey, label: string, inputMode?: "tel" | "email") {
    return (
      <Labeled label={label}>
        <SavedField value={sheet[key]} label={label} inputMode={inputMode} maxLength={TEXT_LIMITS.short}
          onSave={(next) => patchHeader({ [key]: next } as EventHeaderPatch)} />
      </Labeled>
    );
  }

  function guests(next: string) {
    if (!next) return patchHeader({ guests: null });
    return /^\d+$/.test(next) ? patchHeader({ guests: Number(next) }) : false;
  }

  return (
    <section aria-label={t("details")} className={`${CARD} grid gap-2 sm:grid-cols-2`}>
      <Labeled label={t("form_name")} wide>
        <SavedField value={sheet.name} label={t("form_name")} maxLength={TEXT_LIMITS.name}
          onSave={(name) => (name ? patchHeader({ name }) : false)} />
      </Labeled>
      <Labeled label={t("form_type")}>
        <SavedField value={sheet.type} label={t("form_type")}
          options={[{ value: "wedding", label: t("type_wedding") }, { value: "event", label: t("type_event") }]}
          onSave={(type) => patchHeader({ type: type as EventType })} />
      </Labeled>
      <Labeled label={t("guests")}>
        <SavedField value={sheet.guests === null ? "" : String(sheet.guests)} label={t("guests")} inputMode="numeric"
          onSave={guests} />
      </Labeled>
      <Labeled label={t("form_date")}>
        <SavedField type="date" value={sheet.eventDate ?? ""} label={t("form_date")}
          onSave={(next) => patchHeader({ eventDate: next || null })} />
      </Labeled>
      <Labeled label={t("time")}>
        <SavedField type="time" value={sheet.eventTime ?? ""} label={t("time")}
          onSave={(next) => patchHeader({ eventTime: next || null })} />
      </Labeled>
      {text("venue", t("form_venue"))}
      {text("venueAddress", t("venue_address"))}
      {text("contactName", t("contact_name"))}
      {text("contactPhone", t("contact_phone"), "tel")}
      {text("contactEmail", t("contact_email"), "email")}
      <Labeled label={t("notes")} wide>
        <SavedField multiline value={sheet.notes} label={t("notes")} maxLength={TEXT_LIMITS.long}
          onSave={(notes) => patchHeader({ notes })} />
      </Labeled>
    </section>
  );
}
