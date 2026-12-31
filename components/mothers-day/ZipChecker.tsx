"use client";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { findDeliveryZoneByZip, isValidZip } from "@/lib/delivery-zones";
import { trackZipCheckPass, trackZipCheckFail } from "@/lib/analytics";
import type { Locale } from "@/types/locale";

type Result =
  | { kind: "pass"; zip: string; zoneLabel: string; price: string }
  | { kind: "fail"; zip: string }
  | { kind: "invalid" }
  | { kind: "idle" };

function formatPrice(priceCents: number, priceCentsMax?: number): string {
  const lo = `$${Math.round(priceCents / 100)}`;
  if (priceCentsMax && priceCentsMax !== priceCents) {
    return `${lo}–$${Math.round(priceCentsMax / 100)}`;
  }
  return lo;
}

export function ZipChecker({ locale }: { locale: Locale }) {
  const t = useTranslations("mothers_day");
  const [value, setValue] = useState("");
  const [result, setResult] = useState<Result>({ kind: "idle" });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const zip = value.trim();
    if (!isValidZip(zip)) {
      setResult({ kind: "invalid" });
      return;
    }
    const zone = findDeliveryZoneByZip(zip);
    if (zone) {
      const label = zone.label[locale];
      const price = formatPrice(zone.priceCents, zone.priceCentsMax);
      trackZipCheckPass({ zip, zoneId: zone.id });
      setResult({ kind: "pass", zip, zoneLabel: label, price });
    } else {
      trackZipCheckFail({ zip });
      setResult({ kind: "fail", zip });
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-2">
      <div className="flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          pattern="\d{5}"
          maxLength={5}
          placeholder={t("zip_placeholder")}
          aria-label={t("zip_placeholder")}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setResult({ kind: "idle" });
          }}
          className="flex-1 rounded-md border border-ink/20 bg-bone px-3 py-2 text-sm text-ink"
        />
        <button
          type="submit"
          className="rounded-md bg-ink px-4 py-2 text-sm font-medium text-bone hover:bg-ink/90 active:scale-[0.97] will-change-transform transition-[transform,background-color,border-color,color,opacity] [transition-duration:var(--motion-fast)]"
        >
          {t("zip_check")}
        </button>
      </div>
      {result.kind === "pass" && (
        <p className="text-sm text-ink">
          {t("zip_pass", { zone: result.zoneLabel })}{" "}
          <span className="font-semibold">{result.price}</span>
        </p>
      )}
      {result.kind === "fail" && (
        <p className="text-sm text-ink">
          {t("zip_fail", { zip: result.zip })}{" "}
          <a className="underline" href={`/${locale}/contact`}>
            {t("zip_fail_link")}
          </a>
        </p>
      )}
      {result.kind === "invalid" && (
        <p className="text-sm text-ink/70">{t("zip_invalid")}</p>
      )}
    </form>
  );
}
