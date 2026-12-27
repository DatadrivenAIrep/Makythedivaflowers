/** One line of an account: what it is, and how much, with a hairline between lines. */
export default function AmountRow({ label, value, strong, testId }: { label: string; value: string; strong?: boolean; testId?: string }) {
  return (
    <div data-testid={testId} className="flex items-baseline justify-between gap-3 border-t border-admin-line py-2.5 text-[15px] first:border-t-0">
      <span className={strong ? "font-bold text-ink" : "text-mute-600"}>{label}</span>
      <span className="whitespace-nowrap font-bold text-ink">{value}</span>
    </div>
  );
}
