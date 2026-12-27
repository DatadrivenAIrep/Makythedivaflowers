"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Field, { Select } from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import { TEXT_LIMITS, type EventType } from "@/lib/events";

type Props = { locale: string; onClose: () => void };

export default function NewEventForm({ locale, onClose }: Props) {
  const t = useTranslations("admin_events");
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState<EventType>("wedding");
  const [eventDate, setEventDate] = useState("");
  const [venue, setVenue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"error_create" | "create_unknown" | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // `busy` only disables the button on the next render; a double tap can beat it.
  const sending = useRef(false);

  function failed(why: "error_create" | "create_unknown") {
    sending.current = false;
    setError(why);
    setBusy(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending.current || !name.trim()) return;
    sending.current = true;
    setBusy(true); setError(null);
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
      if (!res.ok) { failed("error_create"); return; }
      const { event } = (await res.json()) as { event: { id: string } };
      // Stays busy while navigating, so a second tap can't create a duplicate.
      router.push(`/${locale}/admin/events/${event.id}`);
    } catch {
      failed("create_unknown");
    }
  }

  return (
    <Modal title={t("new_event")} closeLabel={t("close")} onClose={onClose} dismissible={!busy} initialFocus={nameRef} footer={
      <div className="flex justify-end gap-2">
        <AdminButton type="button" disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
        <AdminButton type="submit" form="new-event" variant="primary" disabled={busy || !name.trim()}>{busy ? t("creating") : t("create")}</AdminButton>
      </div>
    }>
      <form id="new-event" onKeyDown={ignoreHeldEnter} onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field ref={nameRef} label={t("form_name")} required maxLength={TEXT_LIMITS.name} autoComplete="off" value={name} readOnly={busy} onChange={(e) => setName(e.target.value)} />
        <Select label={t("form_type")} value={type} disabled={busy} onChange={(e) => setType(e.target.value as EventType)}>
          <option value="wedding">{t("type_wedding")}</option>
          <option value="event">{t("type_event")}</option>
        </Select>
        <Field label={t("form_date")} type="date" value={eventDate} readOnly={busy} onChange={(e) => setEventDate(e.target.value)} />
        <Field label={t("form_venue")} maxLength={TEXT_LIMITS.short} autoComplete="off" value={venue} readOnly={busy} onChange={(e) => setVenue(e.target.value)} />
        {error && <Notice>{t(error)}</Notice>}
      </form>
    </Modal>
  );
}
