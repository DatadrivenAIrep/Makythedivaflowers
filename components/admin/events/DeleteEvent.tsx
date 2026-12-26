"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { confirmsEventName } from "@/lib/events";
import { useEventSheet } from "./EventSheetView";
import { BUTTON, CARD, FIELD, TEXT_BUTTON } from "./styles";
import { useOneAtATime } from "./useOneAtATime";

/** Deletes the whole event, once its name has been typed. */
export default function DeleteEvent() {
  const t = useTranslations("admin_events");
  const { locale, sheet } = useEventSheet();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<"error_delete_event" | "error_session" | null>(null);
  // Leaving can take a moment on a slow connection: the button must not come back meanwhile.
  const [deleted, setDeleted] = useState(false);
  const [busy, once] = useOneAtATime();
  const confirmed = confirmsEventName(typed, sheet.name);

  function close() {
    setOpen(false);
    setTyped("");
    setError(null);
  }

  function remove(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmed || deleted) return;
    void once(async () => {
      setError(null);
      try {
        const res = await fetch(`/api/admin/events/${sheet.id}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirmName: typed }),
        });
        // 404: already gone, maybe by an earlier try whose answer got lost.
        if (res.ok || res.status === 404) {
          setDeleted(true);
          router.replace(`/${locale}/admin/events`);
        } else {
          setError(res.status === 401 ? "error_session" : "error_delete_event");
        }
      } catch {
        setError("error_delete_event");
      }
    });
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${TEXT_BUTTON} self-start text-error!`}>
        {t("delete_event")}
      </button>
    );
  }
  return (
    <form onSubmit={remove} aria-label={t("delete_event")} className={`${CARD} flex flex-col gap-3`}>
      <h2 className="font-display text-2xl tracking-tight">{t("delete_event")}</h2>
      <p className="text-[15px]">{t("delete_event_warning")}</p>
      <p className="text-[15px]">{t("delete_event_type", { name: sheet.name })}</p>
      <input autoFocus autoComplete="off" autoCorrect="off" value={typed} onChange={(e) => setTyped(e.target.value)}
        aria-label={t("delete_event_name")} className={FIELD} />
      {error && <p role="alert" className="text-sm text-rose-800">{t(error)}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!confirmed || busy || deleted}
          className="min-h-11 rounded-full bg-error px-5 text-[15px] font-medium text-bone transition-transform active:scale-[0.97] disabled:opacity-40">
          {t("delete_event_confirm")}
        </button>
        <button type="button" disabled={busy || deleted} onClick={close} className={BUTTON}>{t("cancel")}</button>
      </div>
    </form>
  );
}
