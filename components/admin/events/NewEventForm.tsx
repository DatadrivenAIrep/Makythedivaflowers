"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import { TEXT_LIMITS, type EventType } from "@/lib/events";

type Props = { locale: string; onClose: () => void };

const FIELD = "min-h-11 rounded border border-ink/20 bg-bone px-2";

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
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-ink/30 p-4" onClick={onClose}>
      <form onSubmit={(e) => void submit(e)} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg bg-bone p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">{t("new_event")}</h2>
          <button type="button" onClick={onClose} aria-label={t("cancel")}
            className="flex min-h-11 min-w-11 items-center justify-center rounded border border-ink/20"><X size={16} weight="bold" /></button>
        </div>
        {error && <div role="alert" className="mb-2 rounded bg-rose-50 p-2 text-sm text-rose-800">{t("error_create")}</div>}
        <div className="flex flex-col gap-2 text-sm">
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
            className="min-h-11 rounded-lg bg-rouge px-4 text-bone disabled:opacity-50">{t("create")}</button>
        </div>
      </form>
    </div>
  );
}
