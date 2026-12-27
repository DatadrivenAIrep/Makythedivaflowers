type Props = { title: string; eyebrow?: string; description?: string; actions?: React.ReactNode };

/** The screen's title, with an optional line above it, one below, and its own actions on the right. */
export default function PageHeading({ title, eyebrow, description, actions }: Props) {
  return (
    <div className="flex items-end gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[13px] uppercase tracking-[0.12em] text-mute-500">{eyebrow}</p>}
        <h1 className="font-display text-[32px] leading-[1.05] tracking-[-0.02em] text-ink sm:text-[40px]">{title}</h1>
        {description && <p className="mt-2 text-[15px] text-mute-600">{description}</p>}
      </div>
      {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
