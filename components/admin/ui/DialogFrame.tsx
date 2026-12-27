"use client";
import { useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

export type FrameProps = {
  title: React.ReactNode;
  onClose: () => void;
  closeLabel: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** False while something is under way: neither Escape, nor a press outside, nor the X closes it. */
  dismissible?: boolean;
  /** The one field people open this window to fill in; without it, focus goes to the window. */
  initialFocus?: React.RefObject<HTMLElement | null>;
};

/**
 * What SidePanel and Modal share. Mounted means open: the parent renders it to open it and
 * drops it to close it. With one frame over another, only the top one answers to Escape.
 * On a short screen it all scrolls as one piece, so neither the content nor a button is ever out of reach.
 */
export default function DialogFrame({
  title, onClose, closeLabel, children, footer, dismissible = true, initialFocus, headerExtra, className,
}: FrameProps & { headerExtra?: React.ReactNode; className: string }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && dismissible) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/40" />
        <Dialog.Content
          ref={panelRef}
          aria-describedby={undefined}
          // Focus lands on the panel itself, so no control looks picked and no keyboard pops up on a tablet.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            openerRef.current = document.activeElement as HTMLElement | null;
            (initialFocus?.current ?? panelRef.current)?.focus();
          }}
          onCloseAutoFocus={(e) => { e.preventDefault(); openerRef.current?.focus(); }}
          className={cn("fixed z-50 flex flex-col bg-white shadow-xl outline-none transition duration-200 ease-out short:overflow-y-auto", className)}
        >
          <header className="shrink-0 border-b border-admin-line px-4 py-3 sm:px-5">
            <div className="flex items-start gap-3">
              <Dialog.Title className="min-w-0 flex-1 pt-2 font-display text-[22px] leading-tight text-ink [overflow-wrap:anywhere]">{title}</Dialog.Title>
              <button type="button" aria-label={closeLabel} disabled={!dismissible} onClick={onClose}
                className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-mute-500 transition-colors hover:bg-mute-100/60 hover:text-ink disabled:opacity-40">
                <X size={20} aria-hidden />
              </button>
            </div>
            {headerExtra}
          </header>
          <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 short:flex-none short:overflow-visible", !footer && "pb-[max(1rem,env(safe-area-inset-bottom))]")}>
            {children}
          </div>
          {footer && (
            <footer className="shrink-0 overflow-y-auto border-t border-admin-line bg-admin-soft px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 max-h-[40dvh] sm:px-5 short:max-h-none short:overflow-visible">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
