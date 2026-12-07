import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { SITE } from "@/data/site";
import type { Locale } from "@/types/locale";

const TOKENS: Record<string, string> = {
  cutoff: SITE.cutoffTime,
  phone: SITE.phoneDisplay,
  address: `${SITE.address.line1}, ${SITE.address.locality}, ${SITE.address.region}`,
};

/** Replaces {cutoff}, {phone} and {address} with the shop's current values. */
export function fillTokens(text: string): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => TOKENS[key] ?? whole);
}

/** Tokens filled and inline syntax removed — for meta tags and JSON-LD. */
export function plainText(text: string): string {
  return fillTokens(text)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1");
}

/** Where an inline link points: internal paths get the locale, tel:phone the shop line. */
export function resolveHref(href: string, locale: Locale): string {
  if (href === "tel:phone") return SITE.phoneHref;
  if (href.startsWith("/")) return `/${locale}${href}`;
  return href;
}

const INLINE = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
const LINK_CLASS = "text-rouge underline decoration-rouge/40 underline-offset-4 hover:decoration-rouge";

/** Renders the blog's inline syntax: [label](href) and **bold**. */
export function RichText({ text, locale }: { text: string; locale: Locale }) {
  const source = fillTokens(text);
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of source.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(source.slice(last, at));
    if (m[1] !== undefined) {
      const href = resolveHref(m[2], locale);
      out.push(
        href.startsWith("/") ? (
          <Link key={at} href={href} className={LINK_CLASS}>
            {m[1]}
          </Link>
        ) : (
          <a key={at} href={href} className={LINK_CLASS}>
            {m[1]}
          </a>
        ),
      );
    } else {
      out.push(
        <strong key={at} className="font-semibold text-ink">
          {m[3]}
        </strong>,
      );
    }
    last = at + m[0].length;
  }
  if (last < source.length) out.push(source.slice(last));
  return (
    <>
      {out.map((node, i) => (
        <Fragment key={i}>{node}</Fragment>
      ))}
    </>
  );
}
