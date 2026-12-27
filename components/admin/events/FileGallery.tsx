"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { DownloadSimple, FilePdf, Trash, X } from "@phosphor-icons/react/dist/ssr";
import type { EventFile } from "@/lib/event-files";
import { useEventSheet } from "./EventSheetView";

const fileUrl = (file: EventFile) => `/api/admin/event-files/${file.token}`;
const LINK = "flex min-h-11 items-center justify-center gap-2 text-center text-sm underline";

function VideoPreview({ file }: { file: EventFile }) {
  const t = useTranslations("admin_events");
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <a href={`${fileUrl(file)}?download=1`} download className={`${LINK} aspect-video p-2`}>
        <DownloadSimple size={16} />
        {t("download_video")}
      </a>
    );
  }
  return (
    <video controls preload="metadata" src={fileUrl(file)} aria-label={file.originalName}
      // The server-rendered player can fail before React is listening.
      ref={(el) => { if (el?.error) setBroken(true); }}
      onError={() => setBroken(true)} className="aspect-video w-full bg-ink/5" />
  );
}

type Viewing = { file: EventFile; opener: HTMLElement };

function PhotoViewer({ file, opener, onClose }: Viewing & { onClose: () => void }) {
  const t = useTranslations("admin_events");
  const close = useRef<HTMLButtonElement>(null);
  const latestClose = useRef(onClose);
  useEffect(() => { latestClose.current = onClose; });

  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latestClose.current();
      // The close button is the only control, so focus stays on it.
      else if (e.key === "Tab") e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // Passed in: Safari does not focus a button that is clicked.
      opener.focus();
    };
  }, [opener]);

  return (
    <div role="dialog" aria-modal="true" aria-label={file.originalName}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- private token URL, not optimizable */}
      <img src={fileUrl(file)} alt={file.originalName} className="max-h-full max-w-full object-contain" />
      <button ref={close} type="button" aria-label={t("close_photo")} onClick={onClose}
        className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink">
        <X size={20} weight="bold" />
      </button>
    </div>
  );
}

type Props = {
  files: EventFile[];
  /** A piece's main photo: one large tile in the brand's arch. */
  arch?: boolean;
};

export default function FileGallery({ files, arch = false }: Props) {
  const t = useTranslations("admin_events");
  const { sheet, refreshFiles } = useEventSheet();
  const [open, setOpen] = useState<Viewing | null>(null);
  const [deleting, setDeleting] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  if (files.length === 0) return null;
  const sorted = [...files].sort((a, b) => Number(b.kind === "floorplan") - Number(a.kind === "floorplan"));

  async function remove(file: EventFile) {
    if (!window.confirm(t("confirm_delete_file", { name: file.originalName }))) return;
    setFailed(false);
    setDeleting((ids) => [...ids, file.id]);
    try {
      const res = await fetch(`/api/admin/events/${sheet.id}/files/${file.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      // Only now: a list read before the answer could still hold the file.
      await refreshFiles();
    } catch {
      setFailed(true);
    }
    setDeleting((ids) => ids.filter((id) => id !== file.id));
  }

  function preview(file: EventFile) {
    if (file.mime === "application/pdf") {
      return (
        <div className="flex aspect-square flex-col items-center gap-1 p-3 pb-12 pt-5">
          <FilePdf size={32} />
          <span className="line-clamp-2 break-all text-center text-sm">{file.originalName}</span>
          <a href={`${fileUrl(file)}?download=1`} download className={`${LINK} w-full`}
            aria-label={t("download_file", { name: file.originalName })}>
            <DownloadSimple size={16} />
            {t("download")}
          </a>
        </div>
      );
    }
    if (file.kind === "video") return <VideoPreview file={file} />;
    return (
      <button type="button" aria-label={t("view_photo", { name: file.originalName })} onClick={(e) => setOpen({ file, opener: e.currentTarget })}
        className={`block w-full transition-transform active:scale-[0.98] ${arch ? "aspect-[4/5]" : "aspect-square"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- private token URL, not optimizable */}
        <img src={fileUrl(file)} alt={file.originalName} loading="lazy" className="h-full w-full object-cover" />
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className={arch ? "" : "grid grid-cols-2 items-start gap-2.5 sm:grid-cols-3"}>
        {sorted.map((file) => (
          <li key={file.id} className={`relative overflow-hidden bg-mute-100 ${file.kind === "video" ? "col-span-2 sm:col-span-1" : ""} ${arch ? "rounded-b-2xl rounded-t-[10rem]" : "rounded-2xl"}`}>
            {preview(file)}
            <button type="button" aria-label={t("delete_file", { name: file.originalName })}
              disabled={deleting.includes(file.id)} onClick={() => void remove(file)}
              className={`absolute right-1.5 grid size-11 place-items-center rounded-full bg-bone/90 text-ink shadow-sm transition-transform active:scale-95 disabled:opacity-40 ${
                // Over a video's controls at the bottom it would be in the way.
                file.kind === "video" ? "top-1.5" : "bottom-1.5"}`}>
              <Trash size={16} />
            </button>
          </li>
        ))}
      </ul>
      {failed && <p role="alert" className="text-sm text-admin-urgent-ink">{t("error_delete_file")}</p>}
      {open && <PhotoViewer {...open} onClose={() => setOpen(null)} />}
    </div>
  );
}
