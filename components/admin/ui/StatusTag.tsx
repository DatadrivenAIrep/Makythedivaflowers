import { TONE_FILL, type StatusTone } from "./status-tones";

export default function StatusTag({ tone, children }: { tone: StatusTone; children: React.ReactNode }) {
  return (
    <span data-tone={tone} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-bold ${TONE_FILL[tone]}`}>
      <span aria-hidden className="size-[7px] shrink-0 rounded-full bg-current" />
      <span>{children}</span>
    </span>
  );
}
