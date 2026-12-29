"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/types/locale";

/** The same page in the other language, with its filters. */
export function PortalLanguage({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const other = locale === "en" ? "es" : "en";
  return (
    <Link
      href={`/${other}${pathname.slice(locale.length + 1)}${query && `?${query}`}`}
      hrefLang={other}
      lang={other}
      replace
      className="inline-flex min-h-11 items-center px-2 text-sm text-ink/70 underline-offset-4 hover:text-ink hover:underline"
    >
      {other === "es" ? "Español" : "English"}
    </Link>
  );
}
