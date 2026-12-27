"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowsClockwise, Plus, GearSix, QrCode } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "@/components/nav/LocaleSwitcher";
import type { Locale } from "@/types/locale";
import { ADMIN_SECTIONS, currentSection } from "./admin-sections";
import MoreSections from "./MoreSections";
import { useUnreadSmsCount } from "./useUnreadSmsCount";

type Props = {
  locale: string;
  children: React.ReactNode;
  lastUpdated?: string;
  onRefresh?: () => void;
  /** Unread SMS when the page already polls attention; omitted → the shell polls. */
  smsUnread?: number;
};

const TABS = ADMIN_SECTIONS.filter((s) => s.place === "tab");
const ROUND = "grid size-11 shrink-0 place-items-center rounded-full border transition-colors";
const TAB = "flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pt-0.5 focus-visible:outline-offset-[-2px]";
const TAB_IDLE = "border-transparent text-mute-500 hover:text-ink";
const TAB_CURRENT = "border-rouge font-bold text-ink";

export default function DashboardShell({ locale, children, lastUpdated, onRefresh, smsUnread }: Props) {
  const pathname = usePathname();
  const t = useTranslations("admin_dashboard");
  const polledSms = useUnreadSmsCount(smsUnread === undefined);
  const unreadSms = smsUnread ?? polledSms;
  const current = currentSection(pathname);
  const isSettings = current === "settings";
  const rowRef = useRef<HTMLDivElement>(null);

  // The tab row scrolls sideways on phones: keep the current section in view.
  useEffect(() => {
    const row = rowRef.current;
    const tab = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (!row || !tab) return;
    row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-bone">
      {/* At most 7rem tall at every width: the inbox height and the event sheet's sticky column count on it. */}
      <header className="sticky top-0 z-10 border-b border-admin-line bg-white">
        <div className="mx-auto max-w-[1216px] px-4 sm:px-8">
          {/* Row 1: brand + global actions. They never scroll away, so "new order" is always one tap. */}
          <div className="flex items-center gap-2 pt-2.5">
            <Link href={`/${locale}/admin/dashboard`} className="relative flex min-w-0 items-center gap-3 rounded-full">
              <span className="size-11 shrink-0 overflow-hidden rounded-full border border-admin-line">
                <Image src="/brand/logo-mark.webp" alt="" width={88} height={88} priority className="size-full scale-[1.35] object-cover" />
              </span>
              {/* Phones only have room for the seal; the name stays for screen readers. */}
              <span className="sr-only min-w-0 flex-col sm:not-sr-only sm:flex">
                <span className="truncate text-xl font-medium italic leading-tight tracking-tight [font-family:var(--font-admin-wordmark),var(--font-display)]">Maky the Diva</span>
                <span className="truncate text-[11px] uppercase leading-tight tracking-[0.14em] text-mute-500">{t("brand_tagline")}</span>
              </span>
            </Link>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {lastUpdated && <span className="mr-1 hidden text-[13px] text-mute-500 md:inline">{t("last_updated")}: {lastUpdated}</span>}
              {onRefresh && (
                <button type="button" onClick={onRefresh} aria-label={t("refresh")} title={t("refresh")}
                  className={`${ROUND} border-ink/15 hover:bg-mute-100/60`}>
                  <ArrowsClockwise size={18} aria-hidden />
                </button>
              )}
              <Link
                href={`/${locale}/admin/settings`}
                aria-label={t("nav_settings")}
                title={t("nav_settings")}
                aria-current={isSettings ? "page" : undefined}
                className={`${ROUND} ${isSettings ? "border-rouge bg-admin-brand text-admin-brand-ink" : "border-ink/15 hover:bg-mute-100/60"}`}
              ><GearSix size={18} aria-hidden /></Link>
              <LocaleSwitcher current={locale as Locale} className="min-h-11 border-ink/15" />
              <Link
                href={`/${locale}/admin/intake`}
                aria-label={t("nav_new_order")}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-rouge px-3 text-[15px] font-bold text-white transition-colors hover:bg-admin-rouge-hover sm:pl-4 sm:pr-5"
              ><Plus size={18} weight="bold" aria-hidden /> <span className={onRefresh ? "hidden sm:inline" : "hidden min-[390px]:inline"}>{t("nav_new_order")}</span></Link>
            </div>
          </div>
          {/* Row 2: section tabs, always one line. The right edge fades when there is more to scroll to; «Más» stays put. */}
          <nav aria-label={t("nav_sections")} className="mt-1 flex items-stretch gap-3 text-[15px] font-medium sm:gap-7">
            <div
              ref={rowRef}
              data-testid="tab-row"
              className="relative flex min-w-0 gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-7 max-lg:[mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]"
            >
              {TABS.map((s) => {
                const isCurrent = s.id === current;
                if (s.external) {
                  return (
                    <a key={s.id} href={s.path} target="_blank" rel="noopener noreferrer" className={`${TAB} ${TAB_IDLE}`}>
                      <QrCode size={16} weight="bold" aria-hidden />
                      {t(s.labelKey)}
                    </a>
                  );
                }
                return (
                  <Link key={s.id} href={`/${locale}${s.path}`} aria-current={isCurrent ? "page" : undefined}
                    className={`${TAB} ${isCurrent ? TAB_CURRENT : TAB_IDLE}`}>
                    {t(s.labelKey)}
                    {s.id === "messages" && unreadSms > 0 && (
                      <span aria-label={t("sms_unread_badge", { count: unreadSms })}
                        className="min-w-5 rounded-full bg-rouge px-1.5 text-center text-xs font-bold leading-5 text-white">
                        {unreadSms}
                      </span>
                    )}
                  </Link>
                );
              })}
              <span aria-hidden className="w-4 shrink-0 lg:hidden" />
            </div>
            <MoreSections locale={locale} current={current} />
          </nav>
        </div>
      </header>
      <main className="flex-1 px-4 py-4">{children}</main>
    </div>
  );
}
