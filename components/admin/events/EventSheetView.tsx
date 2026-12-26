"use client";
import { createContext, useContext, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import type { EventFile } from "@/lib/event-files";
import type { EventHeaderPatch, EventOp } from "@/lib/event-storage";
import type { EventSheet } from "@/lib/events";
import BaseReturns from "./BaseReturns";
import EventHeaderForm from "./EventHeaderForm";
import FileGallery from "./FileGallery";
import FileUploader from "./FileUploader";
import MaterialTotals from "./MaterialTotals";
import PeopleList from "./PeopleList";
import SectionBlock from "./SectionBlock";
import { BUTTON, CARD } from "./styles";

type EventSheetContextValue = {
  locale: string;
  sheet: EventSheet;
  files: EventFile[];
  /** Both save at once and resolve false, leaving the sheet as it was, when the server refuses. */
  runOp: (op: EventOp) => Promise<boolean>;
  patchHeader: (patch: EventHeaderPatch) => Promise<boolean>;
  refreshFiles: () => Promise<void>;
};

const EventSheetContext = createContext<EventSheetContextValue | null>(null);

export function useEventSheet(): EventSheetContextValue {
  const value = useContext(EventSheetContext);
  if (!value) throw new Error("useEventSheet must be used inside EventSheetView");
  return value;
}

type Props = { locale: string; initial: { sheet: EventSheet; files: EventFile[] } };

export default function EventSheetView({ locale, initial }: Props) {
  const t = useTranslations("admin_events");
  const [sheet, setSheet] = useState(initial.sheet);
  const [files, setFiles] = useState(initial.files);
  const [error, setError] = useState<"save" | "load" | null>(null);
  const [before, setBefore] = useState<Set<string> | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latestRefresh = useRef(0);
  const url = `/api/admin/events/${initial.sheet.id}`;

  /** One request at a time, so an older answer can never overwrite a newer one. */
  function save(path: string, method: "POST" | "PATCH", body: unknown): Promise<boolean> {
    const run = queue.current.then(async () => {
      try {
        const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!res.ok) throw new Error(String(res.status));
        const { event } = (await res.json()) as { event: EventSheet };
        setSheet(event);
        // Removing a piece or a block deletes its files on the server too.
        const items = new Set(event.sections.flatMap((s) => s.items.map((i) => i.id)));
        setFiles((list) => list.filter((f) => f.itemId === null || items.has(f.itemId)));
        return true;
      } catch {
        setError("save");
        return false;
      }
    });
    queue.current = run;
    return run;
  }

  async function refreshFiles() {
    // Uploads and deletions can refresh at once: only the last one asked for may write the list.
    const turn = ++latestRefresh.current;
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const next = ((await res.json()) as { files: EventFile[] }).files;
      if (turn === latestRefresh.current) setFiles(next);
    } catch {
      setError("load");
    }
  }

  const runOp = (op: EventOp) => save(`${url}/ops`, "POST", op);
  const patchHeader = (patch: EventHeaderPatch) => save(url, "PATCH", patch);

  function addSection() {
    setBefore(new Set(sheet.sections.map((s) => s.id)));
    void runOp({ op: "section.add", name: t("new_section_name") });
  }

  return (
    <EventSheetContext.Provider value={{ locale, sheet, files, runOp, patchHeader, refreshFiles }}>
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <div>
          <Link href={`/${locale}/admin/events`} className="inline-flex min-h-11 items-center text-sm text-ink/60 hover:text-ink">
            {t("back")}
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="min-w-0 flex-1 text-lg font-semibold">{sheet.name}</h1>
            <Link href={`/${locale}/admin/events/${sheet.id}/print`} target="_blank" prefetch={false}
              className={`${BUTTON} inline-flex items-center`}>
              {t("print")}
            </Link>
          </div>
        </div>
        {error && (
          // Sticks below the panel's header, so a failure is seen from anywhere in a long sheet.
          <div role="alert" className="sticky top-28 z-20 flex items-center gap-2 rounded bg-rose-50 p-3 text-sm text-rose-800 shadow">
            <span className="flex-1">{t(error === "save" ? "error_save" : "error_load")}</span>
            <button type="button" onClick={() => setError(null)} aria-label={t("dismiss")} className={BUTTON}>
              <X size={16} weight="bold" />
            </button>
          </div>
        )}
        <EventHeaderForm />
        <PeopleList />
        {sheet.sections.map((section, index) => (
          <SectionBlock key={section.id} section={section} first={index === 0} last={index === sheet.sections.length - 1}
            isNew={before !== null && !before.has(section.id)} />
        ))}
        <button type="button" onClick={addSection} className={`${BUTTON} self-start`}>{t("add_section")}</button>
        <MaterialTotals />
        <BaseReturns />
        <section aria-labelledby="event-files-title" className={`${CARD} flex flex-col gap-3`}>
          <h2 id="event-files-title" className="font-semibold">{t("files_title")}</h2>
          <FileGallery files={files.filter((f) => f.itemId === null)} />
          <div className="flex flex-col gap-2">
            <FileUploader floorplan label={t("files_floorplan")} />
            <FileUploader label={t("files_media")} />
          </div>
        </section>
      </div>
    </EventSheetContext.Provider>
  );
}
