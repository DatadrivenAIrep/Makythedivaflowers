"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CaretDown, ChatCircleText, FileText, FlowerTulip, House, LinkSimple, X } from "@phosphor-icons/react/dist/ssr";
import { PortalBrand } from "@/components/partners/PortalBrand";
import { PortalLanguage } from "@/components/partners/PortalLanguage";
import { UnreadContext, useUnread, type Unread } from "@/components/partners/unread";
import { SelectInput } from "@/components/ui/form/SelectInput";
import { SITE } from "@/data/site";
import { cn } from "@/lib/cn";
import { clearDrafts } from "@/lib/partner-order-draft";
import type { Locale } from "@/types/locale";

type Home = { slug: string; name: string };
type Props = { locale: Locale; home: Home; homes: Home[]; unread: Unread; children: React.ReactNode };

const SECTIONS = [
  { key: "home", path: "", Icon: House },
  { key: "orders", path: "/orders", Icon: FlowerTulip },
  { key: "reports", path: "/reports", Icon: FileText },
  { key: "link", path: "/link", Icon: LinkSimple },
  { key: "messages", path: "/messages", Icon: ChatCircleText },
] as const;

/** Every page's frame. A client component: `home` and `homes` end up in the page's HTML, so name and slug only. */
export function PortalShell({ locale, home, homes, unread, children }: Props) {
  const t = useTranslations("partner_portal.frame");
  const pathname = usePathname();
  const router = useRouter();
  const base = `/${locale}/partners/${home.slug}`;
  const [stillIn, setStillIn] = useState(false);
  const signOutRef = useRef<HTMLButtonElement>(null);
  const { count, context } = useUnread(unread);
  /** It fills the screen, ends in its own box and already offers to call. */
  const isChat = pathname === `${base}/messages`;

  return (
    <div
      lang={locale}
      className={cn(
        "min-h-[100dvh] bg-bone pb-[calc(env(safe-area-inset-bottom)+5rem)] text-ink md:pb-0",
        // `data-keyboard` comes from the chat: the keyboard of a phone leaves no room for the menu.
        isChat && "flex flex-col pb-[calc(env(safe-area-inset-bottom)+4rem)] [[data-keyboard]_&]:pb-(--keyboard)",
      )}
    >
      <header className="mx-auto w-full max-w-5xl px-5 pb-5 pt-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <Link href={base} className="-ml-1 inline-flex min-h-11 items-center">
            <PortalBrand />
          </Link>
          <div className="flex items-center">
            <PortalLanguage locale={locale} />
            <SignOut locale={locale} buttonRef={signOutRef} onFailed={setStillIn} />
          </div>
        </div>
        {stillIn && (
          <div role="alert" className="mt-3 flex items-start gap-2 rounded-2xl border border-error/30 py-2 pl-4 pr-2 text-base leading-relaxed text-error">
            <p className="flex-1 py-2">{t("sign_out_failed")}</p>
            <button
              type="button"
              aria-label={t("close_message")}
              onClick={() => {
                setStillIn(false);
                signOutRef.current?.focus();
              }}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full"
            >
              <X aria-hidden size={18} />
            </button>
          </div>
        )}
        {homes.length > 1 ? (
          <div className="relative mt-4 max-w-xl">
            <SelectInput
              // Uncontrolled, and reset when the page moves: the choice stays visible meanwhile.
              key={home.slug}
              defaultValue={home.slug}
              aria-label={t("home_label")}
              onChange={(e) => router.push(`/${locale}/partners/${e.target.value}${pathname.slice(base.length)}`)}
              className="truncate pr-11 text-lg"
            >
              {homes.map((h) => (
                <option key={h.slug} value={h.slug}>{h.name}</option>
              ))}
            </SelectInput>
            <CaretDown aria-hidden size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink/70" />
          </div>
        ) : (
          <p className="mt-4 font-display text-xl leading-snug tracking-tight [overflow-wrap:anywhere] md:text-2xl">{home.name}</p>
        )}
      </header>

      <nav
        aria-label={t("sections")}
        data-bottom-bar
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-bone pb-[env(safe-area-inset-bottom)] [[data-keyboard]_&]:max-md:hidden md:static md:border-b md:pb-0"
      >
        <ul className="mx-auto flex max-w-5xl md:gap-8 md:px-6">
          {SECTIONS.map(({ key, path, Icon }) => {
            const current = pathname === base + path;
            return (
              <li key={key} className="flex-1 md:flex-none">
                <Link
                  href={base + path}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 border-t-2 text-[13px] md:min-h-14 md:flex-row md:gap-2 md:border-b-2 md:border-t-0 md:text-base",
                    current ? "border-rouge font-medium text-ink" : "border-transparent text-ink/70 hover:text-ink",
                  )}
                >
                  <span className={cn("relative", key === "messages" && count > 0 && "md:mr-2")}>
                    <Icon aria-hidden size={22} weight={current ? "regular" : "light"} />
                    {key === "messages" && count > 0 && (
                      <span aria-hidden className="absolute -top-1.5 left-3 min-w-5 rounded-full bg-rouge px-1 text-center text-xs font-medium leading-5 text-bone">
                        {count > 99 ? "99+" : count}
                      </span>
                    )}
                  </span>
                  <span>
                    {t(key)}
                    {key === "messages" && count > 0 && <span className="sr-only">, {t("unread", { count })}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <main className={cn("mx-auto w-full max-w-5xl px-5 py-6 sm:px-6 md:py-10", isChat && "flex flex-1 flex-col py-0 md:py-0")}>
        <UnreadContext value={context}>{children}</UnreadContext>
      </main>

      {!isChat && (
        <footer className="mx-auto max-w-5xl px-5 pb-6 text-base text-ink/75 sm:px-6">
          {t.rich("call", {
            phone: SITE.phoneDisplay,
            tel: (chunks) => (
              <a href={SITE.phoneHref} className="inline-flex min-h-11 items-center whitespace-nowrap text-ink underline underline-offset-4">
                {chunks}
              </a>
            ),
          })}
        </footer>
      )}
    </div>
  );
}

type SignOutProps = {
  locale: Locale;
  buttonRef: React.Ref<HTMLButtonElement>;
  onFailed: (failed: boolean) => void;
};

function SignOut({ locale, buttonRef, onFailed }: SignOutProps) {
  const t = useTranslations("partner_portal.frame");
  const router = useRouter();
  const inFlight = useRef(false);

  async function signOut() {
    if (inFlight.current) return;
    inFlight.current = true;
    onFailed(false);
    const done = await fetch("/api/partners/sign-out", { method: "POST" }).then((r) => r.ok, () => false);
    if (!done) {
      inFlight.current = false;
      return onFailed(true);
    }
    clearDrafts();
    router.replace(`/${locale}/partners`);
    router.refresh();
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={signOut}
      className="inline-flex min-h-11 min-w-11 items-center justify-end whitespace-nowrap pl-2 text-sm text-ink/70 underline-offset-4 hover:text-ink hover:underline"
    >
      {t("sign_out")}
    </button>
  );
}
