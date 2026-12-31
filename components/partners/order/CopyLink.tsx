"use client";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { Copy } from "@phosphor-icons/react/dist/ssr";
import { PORTAL_BUTTON, PORTAL_INPUT, PORTAL_PRIMARY } from "@/components/partners/styles";

/** The family's payment link. Without a clipboard it shows the link, ready to copy by hand. */
export function CopyLink({ url, primary = false }: { url: string; primary?: boolean }) {
  const t = useTranslations("partner_portal.waiting");
  const [said, setSaid] = useState<"" | "copied" | "by_hand">("");
  const ref = useRef<HTMLInputElement>(null);

  async function copy() {
    // Emptied first, so that a second copy is announced too.
    setSaid("");
    try {
      await navigator.clipboard.writeText(url);
      setSaid("copied");
    } catch {
      flushSync(() => setSaid("by_hand"));
      ref.current?.select();
    }
  }

  return (
    <>
      <button type="button" data-primary={primary} onClick={() => void copy()} className={primary ? PORTAL_PRIMARY : PORTAL_BUTTON}>
        <Copy aria-hidden size={20} />
        {t("copy")}
      </button>
      <span role="status" className={said ? "basis-full text-base" : "sr-only"}>{said && t(said)}</span>
      {said === "by_hand" && <input ref={ref} readOnly value={url} aria-label={t("link")} className={PORTAL_INPUT} />}
    </>
  );
}
