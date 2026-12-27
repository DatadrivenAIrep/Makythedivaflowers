"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, UploadSimple, X } from "@phosphor-icons/react/dist/ssr";
import { prepareEventPhoto, uploadEventFile } from "@/lib/client/event-upload";
import type { EventFileKind } from "@/lib/event-files";
import { useActivity } from "./activity";
import { useEventSheet } from "./EventSheetView";
import { BUTTON } from "./styles";

const VIDEO_TYPES = ["video/mp4", "video/quicktime"];
const KNOWN_ERRORS = ["cannot_decode", "too_large", "event_full", "storage_full", "bad_type", "network"] as const;

type Row = { key: number; name: string; sent: number; total: number; error?: string };

type Props = {
  /** Set for a piece's files; without it they belong to the event. */
  itemId?: string;
  /** Takes images and PDFs as floor plans, instead of photos and videos. */
  floorplan?: boolean;
  label: string;
  ariaLabel?: string;
  /** Fills the place of a piece's missing photo. */
  arch?: boolean;
};

/** What the file is uploaded as, or null when this button does not take it. */
function kindOf(file: File, floorplan: boolean): { kind: EventFileKind; image: boolean } | null {
  // Some browsers give an iPhone HEIC no type at all; it still deserves the HEIC explanation.
  const image = file.type.startsWith("image/") || (!file.type && /\.hei[cf]$/i.test(file.name));
  if (image) return { kind: floorplan ? "floorplan" : "photo", image };
  if (floorplan) return file.type === "application/pdf" ? { kind: "floorplan", image } : null;
  return VIDEO_TYPES.includes(file.type) ? { kind: "video", image } : null;
}

export default function FileUploader({ itemId, floorplan = false, label, ariaLabel, arch = false }: Props) {
  const t = useTranslations("admin_events");
  const { sheet, refreshFiles } = useEventSheet();
  const uploads = useActivity()?.uploads;
  const [rows, setRows] = useState<Row[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const running = useRef(new Map<number, AbortController>());
  const queue = useRef<Promise<void>>(Promise.resolve());

  // Deleting the piece or leaving the sheet stops what is still going up.
  useEffect(() => {
    const controllers = running.current;
    return () => controllers.forEach((c) => c.abort());
  }, []);

  const change = (key: number, patch: Partial<Row>) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const drop = (key: number) => setRows((list) => list.filter((r) => r.key !== key));

  async function send(key: number, file: File, signal: AbortSignal) {
    if (signal.aborted) return;
    const type = kindOf(file, floorplan);
    if (!type) return change(key, { error: "bad_type" });
    let blob: Blob = file;
    let originalName = file.name;
    if (type.image) {
      const photo = await prepareEventPhoto(file);
      if (signal.aborted) return;
      if (!photo.ok) return change(key, { error: photo.error });
      blob = photo.blob;
      originalName = `${file.name.replace(/\.[^.]*$/, "")}.jpg`;
    }
    const result = await uploadEventFile({
      eventId: sheet.id, itemId, kind: type.kind, file: blob, originalName, signal,
      onProgress: (p) => change(key, { sent: p.sentBytes, total: p.totalBytes }),
    });
    if (result.ok || result.error === "already_completed") {
      drop(key);
      await refreshFiles();
    } else if (result.error !== "cancelled") {
      change(key, { error: result.error });
    }
  }

  /** Files go up one after another, including ones picked while others are still going. */
  function pick(chosen: File[]) {
    for (const file of chosen) {
      const key = ++nextKey.current;
      const controller = new AbortController();
      running.current.set(key, controller);
      uploads?.add(controller);
      setRows((list) => [...list, { key, name: file.name, sent: 0, total: 0 }]);
      queue.current = queue.current
        .then(() => send(key, file, controller.signal))
        .catch(() => change(key, { error: "failed" }))
        .finally(() => {
          running.current.delete(key);
          uploads?.delete(controller);
        });
    }
  }

  function cancel(key: number) {
    running.current.get(key)?.abort();
    drop(key);
  }

  const message = (error: string) => {
    const known = KNOWN_ERRORS.find((code) => code === error);
    return t(`upload_error_${known ?? "generic"}`);
  };

  return (
    <div className="flex flex-col gap-2">
      <button type="button" aria-label={ariaLabel} onClick={() => input.current?.click()}
        className={arch
          ? "flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 rounded-b-2xl rounded-t-[10rem] bg-mute-100 p-3 text-center text-[15px] leading-tight text-mute-500 transition-[background-color,transform] hover:bg-mute-200 active:scale-[0.98]"
          : `${BUTTON} inline-flex items-center justify-center gap-2 leading-tight ${itemId ? "px-2!" : "self-start"}`}>
        {arch ? <Plus size={22} /> : <UploadSimple size={16} className="shrink-0" />}
        {label}
      </button>
      <input ref={input} type="file" multiple hidden
        accept={floorplan ? "image/*,.heic,.heif,application/pdf" : "image/*,.heic,.heif,video/mp4,video/quicktime"}
        onChange={(e) => {
          pick(Array.from(e.target.files ?? []));
          e.target.value = ""; // so the same file can be picked again
        }} />
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.key} className="flex flex-wrap items-center gap-2 text-sm">
              <div className="min-w-24 flex-1">
                <p className="truncate">{row.name}</p>
                {row.error ? (
                  <p role="alert" className="text-admin-urgent-ink">{message(row.error)}</p>
                ) : (
                  // Without a value the bar is indeterminate: waiting, preparing or sending the first part.
                  <progress className="h-2 w-full accent-rouge" aria-label={t("uploading", { name: row.name })}
                    max={row.total || 1} value={row.total ? row.sent : undefined} />
                )}
              </div>
              {row.error ? (
                <button type="button" aria-label={t("remove_named", { name: row.name })} onClick={() => drop(row.key)}
                  className={BUTTON}>
                  <X size={16} weight="bold" />
                </button>
              ) : (
                <button type="button" aria-label={t("cancel_upload", { name: row.name })} onClick={() => cancel(row.key)}
                  className={BUTTON}>
                  {t("cancel")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
