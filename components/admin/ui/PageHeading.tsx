type Props = {
  title: string;
  eyebrow?: React.ReactNode;
  description?: string;
  actions?: React.ReactNode;
  /** Actions that need their own line on narrow screens. */
  wide?: boolean;
};

/** The screen's title, with an optional line above it, one below, and its own actions on the right. */
export default function PageHeading({ title, eyebrow, description, actions, wide }: Props) {
  return (
    <div className={wide ? "flex flex-col gap-4 lg:flex-row lg:items-end" : "flex items-end gap-4"}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[13px] uppercase tracking-[0.12em] text-mute-500">{eyebrow}</p>}
        <h1 className="font-display text-[32px] leading-[1.05] tracking-[-0.02em] text-ink sm:text-[40px]">{title}</h1>
        {description && <p className="mt-2 text-[15px] text-mute-600">{description}</p>}
      </div>
      {actions && <div className={wide ? "flex flex-wrap items-center gap-2 lg:ml-auto lg:justify-end" : "ml-auto flex shrink-0 items-center gap-2"}>{actions}</div>}
    </div>
  );
}
