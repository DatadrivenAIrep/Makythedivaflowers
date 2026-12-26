"use client";
import { createContext, useContext, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { X } from "@phosphor-icons/react/dist/ssr";
import type { EventFile } from "@/lib/event-files";
import type { EventHeaderPatch } from "@/lib/event-storage";
import type { EventSheet } from "@/lib/events";
import { ActivityContext, type SaveResult } from "./activity";
import BaseReturns from "./BaseReturns";
import DeleteEvent from "./DeleteEvent";
import EventHeaderForm from "./EventHeaderForm";
import FileGallery from "./FileGallery";
import FileUploader from "./FileUploader";
import MaterialTotals from "./MaterialTotals";
import PeopleList from "./PeopleList";
import SectionBlock from "./SectionBlock";
import { BUTTON, CARD } from "./styles";
import { useOneAtATime } from "./useOneAtATime";
import { useSheet, type OpInput } from "./useSheet";

type EventSheetContextValue = {
  locale: string;
  sheet: EventSheet;
  files: EventFile[];
  /** Both save at once; unless they resolve "saved", the change is not in the sheet. */
  runOp: (op: OpInput) => Promise<SaveResult>;
  patchHeader: (patch: EventHeaderPatch) => Promise<SaveResult>;
  /** The sheet as last answered, for code that has just waited for a save. */
  latestSheet: () => EventSheet;
  refreshFiles: () => Promise<void>;
};

const EventSheetContext = createContext<EventSheetContextValue | null>(null);

export function useEventSheet(): EventSheetContextValue {
  const value = useContext(EventSheetContext);
  if (!value) throw new Error("useEventSheet must be used inside EventSheetView");
  return value;
}

/** Sends what is being typed: Safari on iPad does not leave a field when a button is tapped. */
function leaveField() {
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) active.blur();
}

type Props = { locale: string; initial: { sheet: EventSheet; files: EventFile[] } };

export default function EventSheetView({ locale, initial }: Props) {
  const t = useTranslations("admin_events");
  const router = useRouter();
  const {
    sheet, files, notice, printBlocked, activity, runOp, patchHeader, refreshFiles, readyToPrint, wouldLoseWork, dismiss, latestSheet,
  } = useSheet(initial);
  const [newSection, setNewSection] = useState<string | null>(null);
  const [adding, addOnce] = useOneAtATime();
  const [printing, printOnce] = useOneAtATime();
  const printUrl = `/${locale}/admin/events/${sheet.id}/print`;

  const addSection = () => addOnce(async () => {
    if ((await runOp({ op: "section.add", name: t("new_section_name") })) !== "saved") return;
    setNewSection(latestSheet().sections.at(-1)?.id ?? null);
  });

  /** The printed page reads the server, so it opens only when everything typed is there. */
  function print(e: React.MouseEvent) {
    e.preventDefault();
    leaveField();
    void printOnce(async () => {
      // Opened before waiting: a browser blocks a tab that a tap did not open directly.
      const tab = window.open("", "_blank");
      if (!(await readyToPrint())) tab?.close();
      else if (tab) tab.location.href = printUrl;
      else router.push(printUrl);
    });
  }

  function leave(e: React.MouseEvent) {
    leaveField();
    if (wouldLoseWork() && !window.confirm(t("confirm_leave"))) e.preventDefault();
  }

  return (
    <EventSheetContext.Provider value={{ locale, sheet, files, runOp, patchHeader, latestSheet, refreshFiles }}>
      <ActivityContext.Provider value={activity}>
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <div>
            <Link href={`/${locale}/admin/events`} onClick={leave}
              className="inline-flex min-h-11 items-center text-sm text-ink/60 hover:text-ink">
              {t("back")}
            </Link>
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 flex-1 text-lg font-semibold">{sheet.name}</h1>
              <Link href={printUrl} target="_blank" prefetch={false} onClick={print} aria-disabled={printing}
                className={`${BUTTON} inline-flex items-center aria-disabled:opacity-40`}>
                {t("print")}
              </Link>
            </div>
          </div>
          {(notice || printBlocked) && (
            // Sticks below the panel's header, so a failure is seen from anywhere in a long sheet.
            <div role="alert" className="sticky top-28 z-20 flex items-center gap-2 rounded bg-rose-50 p-3 text-sm text-rose-800 shadow">
              <div className="flex-1">
                {notice && <p>{t(`error_${notice}`)}</p>}
                {notice === "session" && (
                  // Another tab, so what is typed here stays.
                  <a href={`/${locale}/admin/login`} target="_blank" className="inline-flex min-h-11 items-center font-semibold underline">
                    {t("sign_in")}
                  </a>
                )}
                {printBlocked && <p>{t("error_print")}</p>}
              </div>
              <button type="button" onClick={dismiss} aria-label={t("dismiss")} className={BUTTON}>
                <X size={16} weight="bold" />
              </button>
            </div>
          )}
          <EventHeaderForm />
          <PeopleList />
          {sheet.sections.map((section, index) => (
            <SectionBlock key={section.id} section={section} first={index === 0} last={index === sheet.sections.length - 1}
              isNew={section.id === newSection} />
          ))}
          <button type="button" onClick={() => void addSection()} disabled={adding} className={`${BUTTON} self-start`}>
            {t("add_section")}
          </button>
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
          <DeleteEvent />
        </div>
      </ActivityContext.Provider>
    </EventSheetContext.Provider>
  );
}
