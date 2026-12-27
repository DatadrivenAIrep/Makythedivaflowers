import type { Icon } from "@phosphor-icons/react";

export default function EmptyState({ children, icon: IconCmp }: { children: React.ReactNode; icon?: Icon }) {
  return (
    <p className="flex items-center gap-2 text-[15px] text-mute-500">
      {IconCmp && <IconCmp size={20} weight="fill" aria-hidden className="shrink-0 text-admin-good-ink" />}
      <span>{children}</span>
    </p>
  );
}
