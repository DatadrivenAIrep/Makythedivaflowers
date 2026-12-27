"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import AdminButton, { buttonClass } from "@/components/admin/dashboard/AdminButton";
import Notice from "@/components/admin/ui/Notice";

type Props = { inquiryId: string; eventId?: string; locale: string; /** Asks before leaving with something unsaved. */ canLeave?: () => boolean };

/** An inquiry has at most one event sheet: open it, or create it from the inquiry. */
export default function EventSheetButton({ inquiryId, eventId, locale, canLeave = () => true }: Props) {
  const t = useTranslations("admin_pipeline");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  // `busy` only disables the button on the next render; a double tap can beat it.
  const sending = useRef(false);
  const sheet = (id: string) => `/${locale}/admin/events/${id}`;

  if (eventId) return <Link href={sheet(eventId)} className={buttonClass("secondary")} onClick={(e) => { if (!canLeave()) e.preventDefault(); }}>{t("open_event_sheet")}</Link>;

  async function create() {
    if (sending.current || !canLeave()) return;
    sending.current = true;
    setBusy(true);
    setError(false);
    try {
      const res = await fetch("/api/admin/events/from-inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inquiryId }),
      });
      if (!res.ok) throw new Error(String(res.status));
      // Stays disabled while the sheet loads.
      router.push(sheet(((await res.json()) as { event: { id: string } }).event.id));
    } catch {
      sending.current = false;
      setBusy(false);
      setError(true);
    }
  }

  return (
    <div>
      <AdminButton type="button" onClick={() => void create()} disabled={busy}>{t("create_event_sheet")}</AdminButton>
      {error && <div className="mt-2"><Notice>{t("error_event_sheet")}</Notice></div>}
    </div>
  );
}
