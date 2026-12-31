"use client";
import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { PORTAL_BUTTON, PORTAL_H1, PORTAL_H2 } from "@/components/partners/styles";
import { usePortalExit } from "@/components/partners/usePortalExit";
import type { portalLinks } from "@/lib/partner-portal-view";
import type { Locale } from "@/types/locale";

type Props = { locale: Locale; slug: string; links: ReturnType<typeof portalLinks> };

const ABOUT = "max-w-prose text-base leading-relaxed text-ink/75";

export function PortalLink({ locale, slug, links }: Props) {
  const t = useTranslations("partner_portal.share");
  const [buttonLang, setButtonLang] = useState<Locale>(locale);
  const snippet = buttonLang === "es" ? links.snippetEs : links.snippetEn;

  if (!links.active) {
    return (
      <>
        <h1 className={PORTAL_H1}>{t("title")}</h1>
        <p className={`${ABOUT} mt-4`}>{t("inactive")}</p>
        <p className={`${ABOUT} mt-6`}>{t("link")}</p>
        <p className="text-lg [overflow-wrap:anywhere]">{links.url}</p>
      </>
    );
  }

  return (
    <>
      <h1 className={PORTAL_H1}>{t("title")}</h1>
      <p className={`${ABOUT} mt-4`}>{t("about")}</p>
      <CopyField className="mt-6" rows={3} value={links.url} label={t("link")} copy={t("copy_link")} copied={t("link_copied")} byHand={t("link_by_hand")} />

      <section aria-labelledby="qr-title" className="mt-12 border-t border-ink/10 pt-8">
        <h2 id="qr-title" className={PORTAL_H2}>{t("qr_title")}</h2>
        <p className={`${ABOUT} mt-2`}>{t("qr_about")}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by a private route */}
        <img src={qrUrl(slug, "svg")} alt={t("qr_alt")} width={176} height={176} className="mt-5 rounded-lg bg-white" />
        <QrDownloads slug={slug} />
      </section>

      <section aria-labelledby="button-title" className="mt-12 border-t border-ink/10 pt-8">
        <h2 id="button-title" className={PORTAL_H2}>{t("button_title")}</h2>
        <p className={`${ABOUT} mt-2`}>{t("button_about")}</p>
        <fieldset className="mt-4">
          <legend className="text-base">{t("button_language")}</legend>
          <div className="flex gap-6">
            {(["en", "es"] as const).map((lang) => (
              <label key={lang} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-base">
                <input type="radio" name="button-language" checked={buttonLang === lang} onChange={() => setButtonLang(lang)} className="size-5 accent-rouge" />
                {t(lang)}
              </label>
            ))}
          </div>
        </fieldset>
        {/* Built by our server from the slug; inert so that looking at it never leaves the page. */}
        <div inert className="pointer-events-none my-5" dangerouslySetInnerHTML={{ __html: snippet }} />
        {/* A new one per language: "copied" must not stay under a code that was not. */}
        <CopyField key={buttonLang} rows={5} value={snippet} label={t("code")} copy={t("copy_code")} copied={t("code_copied")} byHand={t("code_by_hand")} />
      </section>
    </>
  );
}

type QrFormat = "png" | "svg";
const qrUrl = (slug: string, format: QrFormat) => `/api/partners/${slug}/qr?format=${format}`;

/** Asked for first and saved after: a plain download link would save the "signed out" answer as the picture. */
function QrDownloads({ slug }: { slug: string }) {
  const t = useTranslations("partner_portal.share");
  const exit = usePortalExit();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // State arrives a beat late: a second tap in the same instant would save two files.
  const inFlight = useRef(false);

  async function download(format: QrFormat) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(qrUrl(slug, format), { cache: "no-store" });
      if (exit(res.status)) return;
      if (!res.ok) throw new Error(String(res.status));
      const file = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = file;
      link.download = `qr-${slug}.${format}`;
      link.click();
      // Later: some browsers start to save after the click returns.
      setTimeout(() => URL.revokeObjectURL(file), 60_000);
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mt-5 flex flex-wrap gap-3">
        {(["png", "svg"] as const).map((format) => (
          <button key={format} type="button" aria-disabled={busy} onClick={() => void download(format)} className={`${PORTAL_BUTTON} aria-disabled:opacity-60`}>
            <DownloadSimple aria-hidden size={20} />
            {t(`qr_${format}`)}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-3 min-h-6 text-base">{busy && t("qr_downloading")}</p>
      {failed && <p role="alert" className="text-base leading-relaxed text-error">{t("qr_failed")}</p>}
    </>
  );
}

type CopyFieldProps = { value: string; label: string; copy: string; copied: string; byHand: string; rows: number; className?: string };

function CopyField({ value, label, copy, copied, byHand, rows, className }: CopyFieldProps) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [said, setSaid] = useState("");

  async function copyIt() {
    // Emptied first, so that a second copy is announced too.
    setSaid("");
    try {
      await navigator.clipboard.writeText(value);
      setSaid(copied);
    } catch {
      // No clipboard (an old browser, or no permission): leave it ready to copy by hand.
      ref.current?.focus();
      ref.current?.setSelectionRange(0, value.length);
      setSaid(byHand);
    }
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-base">{label}</label>
      <textarea
        id={id}
        ref={ref}
        readOnly
        rows={rows}
        value={value}
        className="block w-full max-w-2xl resize-none rounded-2xl border border-ink/15 bg-mute-100/60 px-4 py-3 text-base leading-relaxed [overflow-wrap:anywhere]"
      />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={() => void copyIt()} className={PORTAL_BUTTON}>
          <Copy aria-hidden size={20} />
          {copy}
        </button>
        <p aria-live="polite" className="text-base">{said}</p>
      </div>
    </div>
  );
}
