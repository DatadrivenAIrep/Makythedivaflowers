"use client";
import { createContext, useContext, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Printer, X } from "@phosphor-icons/react/dist/ssr";
import type { EventFile } from "@/lib/event-files";
import type { EventHeaderPatch } from "@/lib/event-storage";
import { daysUntil, formatLongDay } from "@/lib/event-format";
import type { EventSheet } from "@/lib/events";
import { ActivityContext, type SaveResult } from "./activity";
import BaseReturns from "./BaseReturns";
import DeleteEvent from "./DeleteEvent";
import EventDetails from "./EventDetails";
import FileGallery from "./FileGallery";
import FileUploader from "./FileUploader";
import MaterialTotals, { MaterialDock } from "./MaterialTotals";
import SectionBlock from "./SectionBlock";
import { CARD, HEADING, ICON_BUTTON, PAGE_BUTTON } from "./styles";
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

/** `today` is the shop's calendar day, "YYYY-MM-DD": the server's and the iPad's clocks may differ. */
type Props = { locale: string; today: string; initial: { sheet: EventSheet; files: EventFile[] } };

export default function EventSheetView({ locale, today, initial }: Props) {
  const t = useTranslations("admin_events");
  const router = useRouter();
  const {
    sheet, files, notice, printBlocked, activity, runOp, patchHeader, refreshFiles, readyToPrint, wouldLoseWork, dismiss, latestSheet,
  } = useSheet(initial);
  const [newSection, setNewSection] = useState<string | null>(null);
  const [adding, addOnce] = useOneAtATime();
  const [printing, printOnce] = useOneAtATime();
  const printUrl = `/${locale}/admin/events/${sheet.id}/print`;

  const days = sheet.eventDate === null ? -1 : daysUntil(sheet.eventDate, today);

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
        <div className="mx-auto max-w-6xl pb-8">
          <Link href={`/${locale}/admin/events`} onClick={leave}
            className="inline-flex min-h-11 items-center text-[15px] text-mute-500 hover:text-ink">
            {t("back")}
          </Link>
          <header className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="min-w-0 flex-1 basis-80">
              <h1 className="font-display text-4xl leading-[1.05] tracking-tight text-balance break-words sm:text-5xl">{sheet.name}</h1>
              <p className="mt-2 text-lg text-mute-700 first-letter:uppercase">
                {[sheet.eventDate ? formatLongDay(sheet.eventDate, locale) : t("no_date"), sheet.eventTime].filter(Boolean).join(", ")}
                {days >= 0 && <span className="font-medium text-rouge"> · {t("days_left", { count: days })}</span>}
              </p>
            </div>
            <Link href={printUrl} target="_blank" prefetch={false} onClick={print} aria-disabled={printing}
              className={`${PAGE_BUTTON} inline-flex items-center gap-2 aria-disabled:opacity-40`}>
              <Printer size={18} />
              {t("print")}
            </Link>
          </header>
          {(notice || printBlocked) && (
            // Sticks below the panel's header, so a failure is seen from anywhere in a long sheet.
            <div role="alert" className="sticky top-32 z-20 mb-6 flex items-center gap-2 rounded-2xl bg-rose-50 p-4 text-[15px] text-rose-800 shadow-lg">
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
              <button type="button" onClick={dismiss} aria-label={t("dismiss")} className={ICON_BUTTON}>
                <X size={16} weight="bold" />
              </button>
            </div>
          )}
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <div className="flex min-w-0 flex-col gap-10">
              <EventDetails />
              {sheet.sections.map((section, index) => (
                <SectionBlock key={section.id} section={section} first={index === 0} last={index === sheet.sections.length - 1}
                  isNew={section.id === newSection} />
              ))}
              <button type="button" onClick={() => void addSection()} disabled={adding} className={`${PAGE_BUTTON} self-start`}>
                {t("add_section")}
              </button>
            </div>
            <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-32 lg:row-span-2 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto lg:rounded-3xl">
              <MaterialTotals />
              <BaseReturns />
            </aside>
            <div className="flex min-w-0 flex-col gap-6">
              <section aria-labelledby="event-files-title" className={`${CARD} flex flex-col gap-4`}>
                <h2 id="event-files-title" className={HEADING}>{t("files_title")}</h2>
                <FileGallery files={files.filter((f) => f.itemId === null)} />
                <div className="flex flex-wrap items-start gap-2">
                  <FileUploader floorplan label={t("files_floorplan")} />
                  <FileUploader label={t("files_media")} />
                </div>
              </section>
              <DeleteEvent />
            </div>
          </div>
          <MaterialDock />
        </div>
      </ActivityContext.Provider>
    </EventSheetContext.Provider>
  );
}
