import { cn } from "@/lib/cn";
import DialogFrame, { type FrameProps } from "./DialogFrame";

/** A full-height panel that comes in from the right. */
export default function SidePanel({ size = "md", ...frame }: FrameProps & { size?: "md" | "xl"; headerExtra?: React.ReactNode }) {
  return (
    <DialogFrame
      {...frame}
      className={cn("inset-y-0 right-0 w-full starting:translate-x-8 starting:opacity-0", size === "xl" ? "max-w-xl" : "max-w-md")}
    />
  );
}
