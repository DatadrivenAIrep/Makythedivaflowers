/** A section's h2 holds only its name; the count sits beside it, so screen readers hear a clean outline. */
export default function SectionTitle({ title, note, large, children }: {
  title: string; note?: React.ReactNode; large?: boolean; children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-8 flex-wrap items-baseline gap-x-2.5">
      <h2 className={`font-display font-medium tracking-[-0.01em] text-ink ${large ? "text-2xl" : "text-xl"}`}>{title}</h2>
      {note != null && <span className="text-sm text-mute-500">{note}</span>}
      {children && <div className="ml-auto">{children}</div>}
    </div>
  );
}
