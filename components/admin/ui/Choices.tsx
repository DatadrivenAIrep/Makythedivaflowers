type Props<T extends string> = {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
};

/** Pick one of a few, all in view. */
export default function Choices<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
          className={`min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors ${
            value === o.id ? "border-ink bg-ink text-white" : "border-ink/15 bg-white text-mute-600 hover:border-ink"
          }`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
