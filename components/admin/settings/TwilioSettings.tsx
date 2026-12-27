"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { PaperPlaneTilt } from "@phosphor-icons/react/dist/ssr";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Field, { Select } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import Result, { type Outcome } from "@/components/admin/ui/Result";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import Switch from "@/components/admin/ui/Switch";
import SecretField, { type SecretFieldLabels } from "./SecretField";
import { putSetting, readSettings, type SaveOutcome, type Settings } from "./settings-api";

const PHONE_RE = /^\+\d{11,15}$/;

const TEST_MESSAGES = [
  "config", "order_received", "payment_link", "payment_confirmed", "out_for_delivery", "ready_for_pickup", "delivered", "review_request",
] as const;

/** Values this page can show at once, without asking the server for its masked version. */
type Plain = "twilio_phone_number" | "twilio_sms_enabled" | "twilio_dry_run";

export default function TwilioSettings() {
  const t = useTranslations("admin_settings");
  const [cfg, setCfg] = useState<Settings | null>(null);
  const [failed, setFailed] = useState(false);
  const [phone, setPhone] = useState("");
  const [phoneInvalid, setPhoneInvalid] = useState(false);
  const [phoneOutcome, setPhoneOutcome] = useState<Outcome | null>(null);
  const [switchOutcome, setSwitchOutcome] = useState<{ key: Plain; outcome: Outcome } | null>(null);
  const [test, setTest] = useState<Outcome | null>(null);
  const [testTo, setTestTo] = useState("");
  const [testTemplate, setTestTemplate] = useState<string>("config");
  const [testLocale, setTestLocale] = useState("es");
  const [busy, setBusy] = useState<"phone" | "switch" | "test" | null>(null);
  // `busy` reaches the buttons on the next render; a double press can beat it.
  const working = useRef(new Set<string>());
  // Two saves can overlap: only the answer to the last question asked is shown.
  const asked = useRef(0);

  /** False when the settings could not be read; what was on screen stays. */
  const reload = useCallback(async () => {
    const turn = ++asked.current;
    try {
      const next = await readSettings();
      if (turn === asked.current) { setCfg(next); setFailed(false); }
      return true;
    } catch {
      return false;
    }
  }, []);
  const firstLoad = useCallback(async () => { if (!(await reload())) setFailed(true); }, [reload]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void firstLoad(); }, [firstLoad]);

  async function save(key: keyof Settings, value: string, done = t("twilio_saved")): Promise<SaveOutcome> {
    const answer = await putSetting(key, value);
    if (answer !== "saved") {
      const why = answer === "invalid" && key === "twilio_account_sid" ? "twilio_err_invalid_sid" : "twilio_error";
      return { ok: false, saved: false, text: t(why) };
    }
    return (await reload()) ? { ok: true, saved: true, text: done } : { ok: false, saved: true, text: t("saved_stale") };
  }

  /** Runs one of each kind at a time. */
  async function once(kind: "phone" | "switch" | "test", action: () => Promise<void>) {
    if (working.current.has(kind)) return;
    working.current.add(kind);
    setBusy(kind);
    await action();
    working.current.delete(kind);
    setBusy(null);
  }

  /** What was saved is shown even if the page could not be refreshed. */
  const keep = (key: Plain, value: string) => setCfg((c) => (c ? { ...c, [key]: value } : c));

  function savePhone() {
    const value = phone.trim();
    setPhoneOutcome(null);
    if (!PHONE_RE.test(value)) { setPhoneInvalid(true); return; }
    void once("phone", async () => {
      const outcome = await save("twilio_phone_number", value);
      if (outcome.saved) { keep("twilio_phone_number", value); setPhone(""); }
      setPhoneOutcome(outcome);
    });
  }

  const toggle = (key: "twilio_sms_enabled" | "twilio_dry_run", next: boolean) => once("switch", async () => {
    setSwitchOutcome(null);
    const value = next ? "true" : "false";
    const outcome = await save(key, value);
    if (outcome.saved) keep(key, value);
    // A switch that moved says it by itself; only what went wrong needs words.
    setSwitchOutcome(outcome.ok ? null : { key, outcome });
  });

  const sendTest = () => once("test", async () => {
    setTest(null);
    try {
      const res = await fetch("/api/admin/settings/twilio-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: testTo.trim(),
          template: testTemplate === "config" ? "" : testTemplate,
          locale: testLocale,
        }),
      });
      const d = (await res.json()) as { ok?: boolean; error?: string };
      setTest(d.ok ? { ok: true, text: t("twilio_test_sent") } : { ok: false, text: testError(d.error) });
    } catch {
      setTest({ ok: false, text: t("twilio_test_no_answer") });
    }
  });

  function testError(code: string | undefined): string {
    if (code === "no_credentials" || code === "sms_disabled" || code === "invalid_number") return t(`twilio_test_err_${code}`);
    return t("twilio_test_err_generic", { error: code ?? "" });
  }

  if (!cfg) {
    return (
      <Card className="flex flex-col gap-4">
        <SectionTitle title={t("section_twilio")} />
        {failed
          ? <Notice action={<AdminButton type="button" onClick={() => void firstLoad()}>{t("retry")}</AdminButton>}>{t("load_error")}</Notice>
          : <EmptyState loaded={false}>{null}</EmptyState>}
      </Card>
    );
  }

  const smsLive = cfg.twilio_sms_enabled === "true";
  const dryRun = cfg.twilio_dry_run === "true";
  const credsComplete = !!cfg.twilio_account_sid && !!cfg.twilio_auth_token && !!cfg.twilio_phone_number;
  const [tone, state] = !smsLive
    ? (["neutral", "twilio_banner_off"] as const)
    : !credsComplete
      ? (["attention", "twilio_banner_incomplete"] as const)
      : dryRun
        ? (["attention", "twilio_banner_sim"] as const)
        : (["good", "twilio_banner_live"] as const);

  const secretLabels = (name: string): SecretFieldLabels => ({
    current: t("twilio_current"),
    notSet: t("twilio_not_set"),
    unknown: t("unknown"),
    save: t("twilio_save"),
    saving: t("twilio_saving"),
    delete: t("twilio_delete"),
    show: t("show_value", { name }),
    hide: t("hide_value", { name }),
    confirmDelete: t("confirm_delete", { name }),
    envSource: t("twilio_env_source"),
  });

  const switchRow = (key: "twilio_sms_enabled" | "twilio_dry_run", label: string, description: string, on: boolean) => (
    <div className="border-t border-admin-line py-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-[15px] font-bold text-ink">{label}</p>
          <p className="text-sm text-mute-600">{description}</p>
        </div>
        <Switch label={label} checked={on} busy={busy === "switch"} onChange={(next) => void toggle(key, next)} onText={t("on")} offText={t("off")} />
      </div>
      {key === "twilio_sms_enabled" && smsLive && <p className="mt-2 text-sm text-admin-attention-ink">{t("twilio_live_warning")}</p>}
      {switchOutcome?.key === key && <Result outcome={switchOutcome.outcome} />}
    </div>
  );

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SectionTitle title={t("section_twilio")} />
        <div className="sm:ml-auto"><StatusTag tone={tone}>{t(state)}</StatusTag></div>
      </div>
      <p className="mb-4 mt-1 text-[15px] text-mute-600">{t("twilio_description")}</p>

      {switchRow("twilio_sms_enabled", t("twilio_sms_label"), t("twilio_sms_desc"), smsLive)}
      {switchRow("twilio_dry_run", t("twilio_dry_run_label"), t("twilio_dry_run_desc"), dryRun)}

      <div className="flex flex-col gap-5 border-t border-admin-line py-5">
        <SecretField label={t("twilio_sid_label")} placeholder={t("twilio_sid_placeholder")} currentMasked={cfg.twilio_account_sid}
          labels={secretLabels(t("twilio_sid_label"))} canDelete={cfg.twilio_account_sid_is_setting}
          onSave={(v) => save("twilio_account_sid", v)} onDelete={() => save("twilio_account_sid", "", t("removed"))} />
        <SecretField label={t("twilio_token_label")} placeholder={t("twilio_token_placeholder")} currentMasked={cfg.twilio_auth_token}
          labels={secretLabels(t("twilio_token_label"))} canDelete={cfg.twilio_auth_token_is_setting}
          onSave={(v) => save("twilio_auth_token", v)} onDelete={() => save("twilio_auth_token", "", t("removed"))} />

        {/* Not a secret: shown in full. */}
        <div>
          <p className="mb-2 text-[15px] text-mute-600">
            {cfg.twilio_phone_number
              ? <>{t("twilio_current")} <span className="tabular-nums text-ink">{cfg.twilio_phone_number}</span></>
              : t("twilio_not_set")}
          </p>
          <div className="flex flex-wrap items-start gap-2">
            <Field label={t("twilio_phone_label")} type="tel" autoComplete="off" className="flex-1 basis-56"
              value={phone} readOnly={busy === "phone"} placeholder={t("twilio_phone_placeholder")}
              error={phoneInvalid ? t("twilio_err_invalid_phone") : undefined}
              onChange={(e) => { setPhone(e.target.value); setPhoneInvalid(false); setPhoneOutcome(null); }} />
            <AdminButton type="button" className="mt-6" disabled={!phone.trim() || busy === "phone"} onClick={savePhone}>{t("twilio_phone_save")}</AdminButton>
          </div>
          <Result outcome={phoneOutcome} />
        </div>
      </div>

      <div className="border-t border-admin-line pt-5">
        <h3 className="text-[15px] font-bold text-ink">{t("twilio_test_title")}</h3>
        <p className="mb-3 mt-0.5 text-sm text-mute-600">{t("twilio_test_hint")}</p>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)]">
          <Select label={t("twilio_test_msg_label")} value={testTemplate} onChange={(e) => setTestTemplate(e.target.value)}>
            {TEST_MESSAGES.map((m) => <option key={m} value={m}>{t(`twilio_test_msg_${m}`)}</option>)}
          </Select>
          <Select label={t("twilio_test_language")} value={testLocale} onChange={(e) => setTestLocale(e.target.value)}>
            <option value="es">Español</option>
            <option value="en">English</option>
          </Select>
          <Field label={t("twilio_test_to_label")} type="tel" inputMode="tel" autoComplete="off" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
        </div>
        <AdminButton type="button" icon={PaperPlaneTilt} className="mt-3" disabled={busy === "test"} onClick={() => void sendTest()}>
          {busy === "test" ? t("twilio_test_sending") : t("twilio_test_button")}
        </AdminButton>
        <Result outcome={test} />
      </div>
    </Card>
  );
}
