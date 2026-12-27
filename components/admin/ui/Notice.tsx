import { WarningCircle } from "@phosphor-icons/react/dist/ssr";

/** Something went wrong, and what can be done about it. */
export default function Notice({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-admin-card bg-admin-urgent px-4 py-3 text-[15px] text-admin-urgent-ink">
      <WarningCircle size={20} weight="fill" aria-hidden className="shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}
