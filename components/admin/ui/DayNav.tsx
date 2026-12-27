import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";

type Props = {
  prevLabel: string;
  nextLabel: string;
  onPrev: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  /** Goes between the two arrows. */
  children?: React.ReactNode;
};

const ARROW =
  "grid size-11 shrink-0 place-items-center rounded-full border border-ink/15 bg-white text-ink transition-colors hover:bg-mute-100/60 disabled:opacity-40 disabled:hover:bg-white";

export default function DayNav({ prevLabel, nextLabel, onPrev, onNext, nextDisabled, children }: Props) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onPrev} aria-label={prevLabel} title={prevLabel} className={ARROW}><CaretLeft size={18} weight="bold" aria-hidden /></button>
      {children}
      <button type="button" onClick={onNext} disabled={nextDisabled} aria-label={nextLabel} title={nextLabel} className={ARROW}><CaretRight size={18} weight="bold" aria-hidden /></button>
    </div>
  );
}
