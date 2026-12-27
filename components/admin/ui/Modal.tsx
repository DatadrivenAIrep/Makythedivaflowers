import DialogFrame, { type FrameProps } from "./DialogFrame";

/** A sheet from the bottom on phones; a centered window from 640 px. */
export default function Modal(props: FrameProps) {
  return (
    <DialogFrame
      {...props}
      className="inset-x-0 bottom-0 max-h-[92dvh] rounded-t-admin-card starting:translate-y-8 starting:opacity-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-admin-card sm:starting:-translate-y-[calc(50%-1rem)]"
    />
  );
}

/** For a form that must not be sent twice: a held Enter would send it again before its error can be read. */
export function ignoreHeldEnter(e: React.KeyboardEvent) {
  if (e.key === "Enter" && e.repeat) e.preventDefault();
}
