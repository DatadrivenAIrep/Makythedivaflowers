import type { Icon } from "@phosphor-icons/react";

type Props = {
  children: React.ReactNode;
  icon?: Icon;
  /** False until there is an answer: «nothing here» must never stand in for «could not look». */
  loaded?: boolean;
};

export default function EmptyState({ children, icon: IconCmp, loaded = true }: Props) {
  if (!loaded) return <div aria-hidden className="h-6 w-2/3 animate-pulse rounded-lg bg-admin-neutral" />;
  return (
    <p className="flex items-center gap-2 text-[15px] text-mute-500">
      {IconCmp && <IconCmp size={20} weight="fill" aria-hidden className="shrink-0 text-admin-good-ink" />}
      <span>{children}</span>
    </p>
  );
}
