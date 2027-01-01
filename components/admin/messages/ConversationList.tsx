"use client";
import { useTranslations } from "next-intl";
import { ArrowDownLeft, ArrowUpRight, MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import StatusTag from "@/components/admin/ui/StatusTag";
import { relativeTime } from "@/lib/relative-time";
import type { Conversation } from "@/lib/conversation-storage";

type Props = {
  /** Already filtered by `search`. */
  conversations: Conversation[];
  selectedKey: string | null;
  loaded: boolean;
  failed: boolean;
  search: string;
  onSearch: (q: string) => void;
  onSelect: (c: Conversation) => void;
  onRetry: () => void;
  locale: string;
};

export default function ConversationList({ conversations, selectedKey, loaded, failed, search, onSearch, onSelect, onRetry, locale }: Props) {
  const t = useTranslations("admin_messages");
  return (
    <>
      <div className="border-b border-admin-line p-3">
        <div className="relative">
          <MagnifyingGlass size={18} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute-500" />
          <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder={t("search")} aria-label={t("search")}
            className="min-h-11 w-full rounded-full border border-ink/15 bg-white pl-11 pr-4 text-base text-ink placeholder:text-mute-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-rouge sm:text-[15px]" />
        </div>
      </div>
      {/* `relative` keeps the hidden labels inside what scrolls. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {failed ? (
          <div className="p-3"><Notice action={<AdminButton onClick={onRetry}>{t("retry")}</AdminButton>}>{t("load_error")}</Notice></div>
        ) : conversations.length === 0 && (
          <div className="px-4 py-5"><EmptyState loaded={loaded}>{search.trim() ? t("no_match") : t("empty")}</EmptyState></div>
        )}
        {conversations.map((c) => {
          const unread = c.unread > 0;
          const Arrow = c.lastDirection === "in" ? ArrowDownLeft : ArrowUpRight;
          return (
            <button key={c.key} type="button" onClick={() => onSelect(c)} aria-current={selectedKey === c.key || undefined}
              className={`flex min-h-16 w-full flex-col justify-center gap-0.5 border-b border-admin-line px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-rouge ${
                selectedKey === c.key ? "bg-admin-brand" : "hover:bg-admin-soft"
              }`}>
              <span className="flex w-full items-center gap-2">
                {unread && <span className="size-2 shrink-0 rounded-full bg-rouge" role="img" aria-label={t("unread")} />}
                <span className={`min-w-0 truncate text-[15px] text-ink ${unread ? "font-bold" : "font-medium"}`}>{c.name}</span>
                <span className={`ml-auto shrink-0 text-[13px] ${unread ? "font-bold text-admin-brand-ink" : "text-mute-600"}`}>{relativeTime(c.lastAt, locale)}</span>
              </span>
              <span className={`flex w-full items-center gap-1.5 text-sm ${unread ? "text-ink" : "text-mute-600"}`}>
                <Arrow size={14} aria-hidden className="shrink-0" />
                <span className="sr-only">{t(c.lastDirection === "in" ? "dir_in" : "dir_out")}</span>
                <span className="truncate">{c.lastPreview}</span>
              </span>
              {c.partner && <span className="mt-0.5"><StatusTag tone="neutral">{t("partner_tag")}</StatusTag></span>}
              {c.homes && <span className="w-full truncate text-[13px] text-mute-600">{c.homes.map((h) => h.name).join(" · ")}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
