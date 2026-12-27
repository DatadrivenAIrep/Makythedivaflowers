"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { TEXT_LIMITS, type EventType } from "@/lib/events";
import { ALERT, FIELD, ICON_BUTTON, PRIMARY } from "./styles";

type Props = { locale: string; onClose: () => void };

export default function NewEventForm({ locale, onClose }: Props) {
  const t = useTranslations("admin_events");
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<EventType>("wedding");
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  // `busy` only disables the button on the next render; a double tap can beat it.
  const sending = useRef(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          type,
          eventDate: eventDate || undefined,
          venue: venue.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const { event } = (await res.json()) as { event: { id: string } };
      // Stays busy while navigating, so a second tap can't create a duplicate.
      router.push(`/${locale}/admin/events/${event.id}`);
    } catch {
      sending.current = false;
      setError(true);
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <form onSubmit={(e) => void submit(e)} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-[0_24px_80px_rgb(14_13_12/0.3)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl tracking-tight">{t("new_event")}</h2>
          <button type="button" onClick={onClose} aria-label={t("cancel")}
            className={`${ICON_BUTTON} -mr-2`}><X size={18} weight="bold" /></button>
        </div>
        {error && <div role="alert" className={`${ALERT} mb-3`}>{t("error_create")}</div>}
        <div className="flex flex-col gap-3">
          <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={TEXT_LIMITS.name}
            aria-label={t("form_name")} placeholder={t("form_name")} className={FIELD} />
          <select value={type} onChange={(e) => setType(e.target.value as EventType)} aria-label={t("form_type")} className={FIELD}>
            <option value="wedding">{t("type_wedding")}</option>
            <option value="event">{t("type_event")}</option>
          </select>
          <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)}
            aria-label={t("form_date")} className={FIELD} />
          <input value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={TEXT_LIMITS.short}
            aria-label={t("form_venue")} placeholder={t("form_venue")} className={FIELD} />
          <button type="submit" disabled={busy || !name.trim()}
            className={`${PRIMARY} mt-1`}>{t("create")}</button>
        </div>
      </form>
    </div>
  );
}
