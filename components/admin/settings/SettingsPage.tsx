"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslations, useLocale } from "next-intl";
import Link from "next/link";
import { CaretRight, Tag } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Field from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import SecretField from "./SecretField";
import TwilioSettings from "./TwilioSettings";
import { putSetting, readSettings, type SaveOutcome } from "./settings-api";

const PLACES_KEY = "google_places_api_key";
const REVIEW_KEY = "google_review_url";

export default function SettingsPage() {
  const t = useTranslations("admin_settings");
  const locale = useLocale();

  const [load, setLoad] = useState<"loading" | "ready" | "failed">("loading");
  const [currentMasked, setCurrentMasked] = useState<string | null | undefined>(undefined);
  const [reviewUrl, setReviewUrl] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewOutcome, setReviewOutcome] = useState<Outcome | null>(null);
  const savingReview = useRef(false);

  const loadAll = useCallback(async () => {
    try {
      const d = await readSettings();
      setCurrentMasked(d.google_places_api_key ?? null);
      setReviewUrl(d.google_review_url ?? "");
      setLoad("ready");
    } catch {
      setLoad("failed");
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadAll(); }, [loadAll]);

  async function savePlaces(value: string): Promise<SaveOutcome> {
    if ((await putSetting(PLACES_KEY, value)) !== "saved") return { ok: false, saved: false, text: t("places_error") };
    try {
      setCurrentMasked((await readSettings()).google_places_api_key ?? null);
      return { ok: true, saved: true, text: t("places_saved") };
    } catch {
      return { ok: false, saved: true, text: t("saved_stale") };
    }
  }

  async function removePlaces(): Promise<SaveOutcome> {
    if ((await putSetting(PLACES_KEY, "")) !== "saved") return { ok: false, saved: false, text: t("places_error") };
    setCurrentMasked(null);
    return { ok: true, saved: true, text: t("removed") };
  }

  async function saveReviewUrl() {
    if (savingReview.current) return;
    savingReview.current = true;
    setReviewBusy(true); setReviewOutcome(null);
    const answer = await putSetting(REVIEW_KEY, reviewUrl.trim());
    savingReview.current = false;
    setReviewBusy(false);
    setReviewOutcome(answer === "saved"
      ? { ok: true, text: t("review_url_saved") }
      : { ok: false, text: t(answer === "invalid" ? "review_url_error" : "places_error") });
  }

  return (
    <div className="mx-auto flex max-w-[860px] flex-col gap-6 pb-16">
      <PageHeading title={t("title")} />

      <Link href={`/${locale}/admin/products`}
        className="flex items-center gap-3.5 rounded-admin-card border border-admin-line bg-white p-4 shadow-admin-card transition-colors hover:bg-admin-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rouge sm:px-5">
        <Tag size={22} aria-hidden className="shrink-0 text-rouge" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-ink">{t("products_link")}</span>
          <span className="block text-sm text-mute-600">{t("products_link_note")}</span>
        </span>
        <CaretRight size={18} aria-hidden className="shrink-0 text-mute-600" />
      </Link>

      <TwilioSettings />

      <Card className="flex flex-col gap-5">
        <SectionTitle title={t("section_integrations")} />
        {load === "failed" && (
          <Notice action={<AdminButton type="button" onClick={() => void loadAll()}>{t("retry")}</AdminButton>}>{t("load_error")}</Notice>
        )}
        <div>
          <SecretField
            label={t("places_label")}
            description={t("places_description")}
            placeholder={t("places_placeholder")}
            currentMasked={currentMasked}
            failed={load === "failed"}
            labels={{
              current: t("places_current"),
              notSet: t("places_not_set"),
              unknown: t("unknown"),
              save: t("places_save"),
              saving: t("places_saving"),
              delete: t("places_delete"),
              show: t("show_value", { name: t("places_label") }),
              hide: t("hide_value", { name: t("places_label") }),
              confirmDelete: t("confirm_delete", { name: t("places_label") }),
            }}
            onSave={savePlaces}
            onDelete={removePlaces}
          />
          <details className="mt-2 text-[15px] text-mute-600">
            <summary className="flex min-h-11 w-fit cursor-pointer select-none items-center font-medium text-rouge hover:underline focus-visible:outline-2 focus-visible:outline-rouge">
              {t("places_instructions_title")}
            </summary>
            <ol className="list-decimal space-y-1 pl-5">
              {t("places_instructions").split("\n").map((line, i) => (
                <li key={i}>{line.replace(/^\d+\.\s*/, "")}</li>
              ))}
            </ol>
          </details>
        </div>

        {/* Until it has been read, an empty box is not an empty link: saving it would erase the real one. */}
        <div className="border-t border-admin-line pt-5">
          <h3 className="text-[15px] font-bold text-ink">{t("review_url_label")}</h3>
          <p className="mb-2 mt-0.5 text-sm text-mute-600">{t("review_url_description")}</p>
          <div className="flex flex-wrap items-end gap-2">
            <Field label={t("review_url_field")} type="url" inputMode="url" autoComplete="off" className="flex-1 basis-56"
              value={reviewUrl} readOnly={load !== "ready" || reviewBusy} placeholder={t("review_url_placeholder")}
              onChange={(e) => { setReviewUrl(e.target.value); setReviewOutcome(null); }} />
            <AdminButton type="button" disabled={load !== "ready" || reviewBusy} onClick={() => void saveReviewUrl()}>
              {reviewBusy ? t("review_url_saving") : t("review_url_save")}
            </AdminButton>
          </div>
          <Result outcome={reviewOutcome} />
        </div>
      </Card>
    </div>
  );
}
