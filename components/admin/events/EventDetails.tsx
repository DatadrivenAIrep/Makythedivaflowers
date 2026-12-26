"use client";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { useEventSheet } from "./EventSheetView";
import EventHeaderForm from "./EventHeaderForm";
import PeopleList from "./PeopleList";
import { CARD, TEXT_BUTTON } from "./styles";

/** Who, where and how many, to read at a glance; the fields open on request. */
export default function EventDetails() {
  const t = useTranslations("admin_events");
  const { sheet } = useEventSheet();
  // A sheet that was just created has nothing to read yet, only fields to fill in.
  const [open, setOpen] = useState(!sheet.venue && !sheet.contactName && sheet.people.length === 0);
  const formId = useId();

  const phone = sheet.contactPhone && (
    <a href={`tel:${sheet.contactPhone.replace(/[^+\d]/g, "")}`} className="underline decoration-mute-300 underline-offset-4">{sheet.contactPhone}</a>
  );
  const facts: [string, React.ReactNode][] = [
    [t("form_venue"), [sheet.venue, sheet.venueAddress].filter(Boolean).join(", ")],
    [t("guests_short"), sheet.guests],
    [t("contact_name"), (sheet.contactName || phone) && <>{sheet.contactName}{sheet.contactName && phone && ", "}{phone}</>],
    [t("people"), sheet.people.map((p) => (p.role ? `${p.name} (${p.role})` : p.name)).join(", ")],
  ];
  const known = facts.filter(([, value]) => value !== null && value !== "");

  return (
    <div>
      {!open && (
        <>
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            {known.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-mute-500">{label}</dt>
                <dd className="text-base">{value}</dd>
              </div>
            ))}
          </dl>
          {sheet.notes && <p className="mt-4 max-w-prose whitespace-pre-line text-base text-mute-700">{sheet.notes}</p>}
        </>
      )}
      <button type="button" aria-expanded={open} aria-controls={formId} onClick={() => setOpen((o) => !o)} className={TEXT_BUTTON}>
        {t(open ? "hide_details" : "see_details")}
      </button>
      {/* Hidden, not removed: a text that could not be saved must still be there. */}
      <div id={formId} hidden={!open} className={`${CARD} mt-1 ${open ? "flex flex-col gap-6" : ""}`}>
        <EventHeaderForm />
        <PeopleList />
      </div>
    </div>
  );
}
