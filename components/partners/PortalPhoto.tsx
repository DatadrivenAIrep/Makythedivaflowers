"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import type { Locale } from "@/types/locale";

/** A copy of what was tapped, so that an update of the list cannot change the photo being looked at. */
export type OpenPhoto = { url: string; title: string; opener: HTMLElement };

type Props = {
  locale: Locale;
  photo: OpenPhoto | null;
  onClose: () => void;
  /** Takes the focus when an update removed the button that opened the photo. */
  fallbackRef: React.RefObject<HTMLElement | null>;
};

export function PortalPhoto({ locale, photo, onClose, fallbackRef }: Props) {
  const t = useTranslations("partner_portal.photo");
  return (
    <Dialog.Root open={photo !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink" />
        {photo && (
          <Dialog.Content
            lang={locale}
            aria-describedby={undefined}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              (photo.opener.isConnected ? photo.opener : fallbackRef.current)?.focus();
            }}
            className="fixed inset-0 z-50 flex flex-col gap-3 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+0.75rem)] text-bone outline-none"
          >
            <div className="flex items-start justify-between gap-4">
              <Dialog.Title className="line-clamp-3 py-2 text-base leading-snug [overflow-wrap:anywhere]">{photo.title}</Dialog.Title>
              <Dialog.Close aria-label={t("close")} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-bone/15 focus-visible:outline-bone">
                <X aria-hidden size={20} />
              </Dialog.Close>
            </div>
            <Picture url={photo.url} title={photo.title} />
          </Dialog.Content>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Picture({ url, title }: { url: string; title: string }) {
  const t = useTranslations("partner_portal.photo");
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");
  return (
    <div className="relative flex min-h-0 flex-1 items-center justify-center">
      {state === "loading" && <p role="status" className="absolute text-base">{t("loading")}</p>}
      {state === "failed" ? (
        <p role="alert" className="text-base">{t("failed")}</p>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- private photo, never through the public image cache
        <img
          src={url}
          alt={t("alt", { title })}
          onLoad={() => setState("shown")}
          onError={() => setState("failed")}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
      )}
    </div>
  );
}
