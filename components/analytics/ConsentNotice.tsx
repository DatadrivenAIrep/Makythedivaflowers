"use client";
import { useEffect, useState } from "react";
import { useParams, usePathname } from "next/navigation";
import Link from "next/link";
import { setConsent, COOKIE_NAME } from "@/lib/consent";
import { isUntrackedPath } from "@/lib/bare-paths";

// Written here: this sits in the root layout, outside the next-intl provider.
// Short on purpose: on one line of a phone it covers as little as it can.
const TEXT = {
  en: { label: "Cookie notice", body: "We use cookies for analytics.", privacy: "Privacy Policy", accept: "Got it" },
  es: { label: "Aviso de cookies", body: "Usamos cookies de analítica.", privacy: "Privacidad", accept: "OK" },
};

export function ConsentNotice() {
  const { locale } = useParams<{ locale: string }>();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hasCookie = document.cookie.split("; ").some((r) => r.startsWith(`${COOKIE_NAME}=`));
    if (!hasCookie) setVisible(true);
  }, []);

  // No analytics runs there; the shop TV has no one to click "Got it" either.
  if (!visible || isUntrackedPath(pathname)) return null;

  function dismiss() {
    setConsent(true);
    setVisible(false);
  }

  const t = locale === "es" ? TEXT.es : TEXT.en;

  // It never stands between a buyer and a button: under the bag, the menu and
  // the dialogs (z-50), and above a page's own bar at the bottom of a phone.
  return (
    <div
      role="region"
      aria-label={t.label}
      className="fixed bottom-4 max-lg:[html:has([data-bottom-bar])_&]:bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] left-4 right-4 sm:left-6 sm:right-auto sm:max-w-md z-[45] bg-bone text-ink rounded-lg shadow-lg border border-ink/10 p-4 flex items-start gap-3"
    >
      <p className="text-[13px] leading-snug flex-1">
        {t.body}{" "}
        <Link href={`/${locale ?? "en"}/legal/privacy`} className="underline">
          {t.privacy}
        </Link>
        .
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="text-[12px] font-mono uppercase tracking-[0.18em] underline shrink-0"
      >
        {t.accept}
      </button>
    </div>
  );
}
