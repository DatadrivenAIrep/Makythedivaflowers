"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import AddressAutocomplete from "@/components/admin/intake/AddressAutocomplete";
import Field, { Select } from "@/components/admin/ui/Field";
import Modal, { ignoreHeldEnter } from "@/components/admin/ui/Modal";
import Notice from "@/components/admin/ui/Notice";
import { money, readAmount } from "@/components/admin/ui/money";
import { DEFAULT_TERMS, SLUG_MAX, slugify } from "@/lib/funeral-partner-defaults";
import type { Overview } from "@/lib/funeral-partner-overview";
import { siteBaseUrl } from "@/lib/site-url";
import type { Terms } from "@/types/funeral-partner";
import { errorKey } from "./errors";

type Props = {
  locale: "en" | "es"; candidates: Overview["candidates"]; onClose: () => void;
  /** The list behind the form is out of date. */
  onStale: () => void;
};

type Home = { id: string; name: string; partnerStatus: string; address: { street1: string; zip: string } };
type NewHome = { name: string; street1: string; city: string; state: string; zip: string };

/** A rule refused it, with the message key to show. */
class Refused extends Error {}
/** The one saved before turned out to be active: its answer was lost. */
class AlreadyPartner extends Error {}

const HOMES_API = "/api/admin/funeral-homes";

async function ask(url: string, method?: string, body?: unknown): Promise<Response> {
  const res = await fetch(url, method
    ? { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
    : { cache: "no-store" });
  if (!res.ok) throw new Refused(await errorKey(res));
  return res;
}

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);

/** null when what is typed is not a set of terms the server would take. */
function readTerms(base: string, top: string, threshold: string, payDays: string): Terms | null {
  const t = {
    basePct: whole(base), topPct: whole(top),
    thresholdCents: threshold.trim() ? readAmount(threshold) : null,
    payDays: whole(payDays),
  };
  const thresholdOk = !threshold.trim() || (t.thresholdCents !== null && t.thresholdCents > 0);
  return t.basePct <= t.topPct && t.topPct <= 30 && t.payDays <= 365 && thresholdOk ? t : null;
}

export default function NewPartnerModal({ locale, candidates, onClose, onStale }: Props) {
  const t = useTranslations("admin_funeral_homes");
  const router = useRouter();
  const [homeId, setHomeId] = useState("");
  const [home, setHome] = useState<NewHome>({ name: "", street1: "", city: "", state: "NY", zip: "" });
  const [phone, setPhone] = useState("");
  const [typedSlug, setTypedSlug] = useState<string | null>(null);
  const [base, setBase] = useState(String(DEFAULT_TERMS.basePct));
  const [top, setTop] = useState(String(DEFAULT_TERMS.topPct));
  const [threshold, setThreshold] = useState("");
  const [payDays, setPayDays] = useState(String(DEFAULT_TERMS.payDays));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // State arrives a beat late: a second press in the same instant would create two homes.
  const inFlight = useRef(false);
  /** The home this form already saved, so a retry activates it instead of saving another. */
  const saved = useRef<{ id: string; key: string } | null>(null);
  /** What was sent to be saved, answered or not: a match for it later is ours. */
  const posted = useRef(new Set<string>());
  const mine = useRef(new Set<string>());

  const picked = candidates.find((c) => c.id === homeId);
  const slug = typedSlug ?? slugify(picked?.name ?? home.name);
  const terms = readTerms(base, top, threshold, payDays);
  const complete = picked !== undefined || (
    home.name.trim().length >= 2 && home.street1.trim().length >= 3 && home.city.trim().length >= 2 &&
    home.state.trim().length === 2 && /^\d{5}(-\d{4})?$/.test(home.zip.trim())
  );
  const valid = complete && slug !== "" && terms !== null;
  // Terms explain themselves beside their fields.
  const missing = [
    !picked && home.name.trim().length < 2 && "form_name",
    !picked && home.street1.trim().length < 3 && "form_street",
    !picked && home.city.trim().length < 2 && "form_city",
    !picked && home.state.trim().length !== 2 && "form_state",
    !picked && !/^\d{5}(-\d{4})?$/.test(home.zip.trim()) && "form_zip",
    slug === "" && "form_slug",
  ].filter((key): key is string => !!key).map((key) => t(key));
  const set = (patch: Partial<NewHome>) => setHome((h) => ({ ...h, ...patch }));

  /** The saved home for what is typed: the one from before, or a new one. */
  async function saveHome(): Promise<string> {
    const name = home.name.trim();
    const address = {
      street1: home.street1.trim(), city: home.city.trim(), state: home.state.trim().toUpperCase(),
      zip: home.zip.trim(), country: "US",
    };
    const key = JSON.stringify([name, address]);
    if (saved.current?.key === key) return saved.current.id;
    // Name or address changed since saving: the earlier one is replaced, not left behind.
    if (saved.current && mine.current.has(saved.current.id)) {
      await ask(HOMES_API, "DELETE", { id: saved.current.id }).catch((e: Error) => {
        throw e.message === "error_has_partnership" ? new AlreadyPartner() : e;
      });
    }
    saved.current = null;
    const find = async (res: Response) =>
      ((await res.json()) as { homes: Home[] }).homes.find((h) =>
        h.partnerStatus === "none" && h.name === name && h.address.street1 === address.street1 && h.address.zip === address.zip);
    let found = await find(await ask(HOMES_API));
    if (!found) {
      posted.current.add(key);
      found = await find(await ask(HOMES_API, "POST", { name, phone: phone.trim() || undefined, address }));
    }
    if (!found) throw new Refused("error_generic");
    if (posted.current.has(key)) mine.current.add(found.id);
    saved.current = { id: found.id, key };
    return found.id;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlight.current || !valid) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const id = picked ? picked.id : await saveHome();
      await ask(`${HOMES_API}/${id}`, "PATCH", {
        status: "active", slug, terms,
        // Sent again here: only activation says when a phone is not one.
        // Never empty: that would erase the phone already saved.
        ...(picked || !phone.trim() ? {} : { phone: phone.trim() }),
      });
      // Not released: until the new page is in, Enter would send it again.
      router.push(`/${locale}/admin/funeral-homes/${id}`);
    } catch (err) {
      const key = err instanceof Refused ? err.message : "error_no_answer";
      // With no answer it may be active: only a refusal says it is not.
      const notActive = !picked && saved.current && err instanceof Refused;
      if (err instanceof AlreadyPartner) {
        onStale();
        setError(t("already_partner"));
      } else if (notActive) {
        setError(key === "error_generic" ? t("saved_not_active_generic") : t("saved_not_active", { reason: t(key) }));
      } else {
        setError(t(key));
      }
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal title={t("new_partner")} closeLabel={t("close")} onClose={onClose} dismissible={!busy} footer={
      <div className="space-y-3">
        {error && <Notice>{error}</Notice>}
        {!busy && missing.length > 0 && (
          <p id="new-partner-missing" className="text-[13px] text-mute-600">{t("still_missing", { fields: missing.join(", ") })}</p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <AdminButton disabled={busy} onClick={onClose}>{t("cancel")}</AdminButton>
          <AdminButton type="submit" form="new-partner" variant="primary" disabled={busy || !valid} aria-describedby={missing.length > 0 ? "new-partner-missing" : undefined}>{t("save")}</AdminButton>
        </div>
      </div>
    }>
      <form id="new-partner" onKeyDown={ignoreHeldEnter} onSubmit={(e) => void submit(e)} className="space-y-4">
        {candidates.length > 0 && (
          <Select label={t("form_home")} value={homeId} onChange={(e) => { setHomeId(e.target.value); setTypedSlug(null); setError(null); }}>
            <option value="">{t("form_home_new")}</option>
            {candidates.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.city}</option>)}
          </Select>
        )}
        {!picked && (
          <>
            <Field label={t("form_name")} maxLength={80} value={home.name} onChange={(e) => set({ name: e.target.value })} />
            <Field label={t("form_phone")} maxLength={20} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <AddressAutocomplete label={t("form_street")} maxLength={120} value={home.street1}
              // A Google pick is another place: the old city and ZIP must not stay.
              onChange={(street1, replaced) => set(replaced ? { street1, city: "", zip: "" } : { street1 })}
              onSelect={(a) => set({ street1: a.street1, city: a.city, state: a.state, zip: a.zip })} />
            <Field label={t("form_city")} value={home.city} onChange={(e) => set({ city: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("form_state")} maxLength={2} value={home.state} onChange={(e) => set({ state: e.target.value })} />
              <Field label={t("form_zip")} inputMode="numeric" value={home.zip} onChange={(e) => set({ zip: e.target.value })} />
            </div>
          </>
        )}
        <div>
          <Field label={t("form_slug")} maxLength={SLUG_MAX} autoCapitalize="none" value={slug} onChange={(e) => setTypedSlug(e.target.value.toLowerCase())} />
          {slug && <p className="mt-1 text-[13px] text-mute-600 [overflow-wrap:anywhere]">{t("slug_preview", { url: `${siteBaseUrl()}/f/${slug}` })}</p>}
        </div>
        <fieldset className="space-y-3">
          <legend className="mb-2 font-display text-lg text-ink">{t("form_terms")}</legend>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("form_base")} inputMode="numeric" value={base} onChange={(e) => setBase(e.target.value)} />
            <Field label={t("form_top")} inputMode="numeric" value={top} onChange={(e) => setTop(e.target.value)} />
          </div>
          <Field label={t("form_threshold")} sign="$" inputMode="decimal" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
          <Field label={t("form_pay_days")} inputMode="numeric" value={payDays} onChange={(e) => setPayDays(e.target.value)} />
          {terms === null ? <Notice>{t("error_terms_invalid")}</Notice> : (
            <p className="text-[15px] text-mute-600">
              {terms.thresholdCents === null
                ? t("threshold_none", { base: terms.basePct })
                : t("threshold_some", { amount: money(terms.thresholdCents), base: terms.basePct, top: terms.topPct })}
            </p>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}
