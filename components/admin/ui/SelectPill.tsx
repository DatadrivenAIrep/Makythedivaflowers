import { CaretDown } from "@phosphor-icons/react/dist/ssr";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { id: string; label: string }[];
  /** Tinted when it is narrowing the list. */
  active?: boolean;
};

/** One value out of a list, with the phone's own picker. For several at once there is FilterMenu. */
export default function SelectPill({ label, value, onChange, options, active }: Props) {
  return (
    <span className="relative inline-flex min-w-0 max-w-full">
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
        className={`min-h-11 w-full min-w-0 appearance-none truncate rounded-full border pl-4 pr-9 text-base font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge sm:text-sm ${
          active ? "border-rouge/40 bg-admin-brand text-admin-brand-ink" : "border-ink/15 bg-white text-ink hover:border-ink"
        }`}>
        {options.map((o) => <option key={o.id} value={o.id} className="bg-white text-ink">{o.label}</option>)}
      </select>
      <CaretDown size={14} weight="bold" aria-hidden className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
    </span>
  );
}
