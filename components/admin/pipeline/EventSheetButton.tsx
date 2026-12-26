"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

type Props = { inquiryId: string; eventId?: string; locale: string };

const STYLE = "inline-flex min-h-11 items-center rounded-lg border border-ink/20 px-3 text-sm hover:bg-ink/5";

/** An inquiry has at most one event sheet: open it, or create it from the inquiry. */
export default function EventSheetButton({ inquiryId, eventId, locale }: Props) {
  const t = useTranslations("admin_pipeline");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  // `busy` only disables the button on the next render; a double tap can beat it.
  const sending = useRef(false);
  const sheet = (id: string) => `/${locale}/admin/events/${id}`;

  if (eventId) return <Link href={sheet(eventId)} className={STYLE}>{t("open_event_sheet")}</Link>;

  async function create() {
    if (sending.current) return;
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
    <>
      <button type="button" onClick={() => void create()} disabled={busy} className={`${STYLE} disabled:opacity-50`}>
        {t("create_event_sheet")}
      </button>
      {error && <div role="alert" className="mt-2 rounded bg-rose-50 p-2 text-sm text-rose-800">{t("error_event_sheet")}</div>}
    </>
  );
}
