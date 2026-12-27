"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Outcome } from "@/components/admin/ui/Result";
import AdminButton from "@/components/admin/dashboard/AdminButton";
import Card from "@/components/admin/ui/Card";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatBand from "@/components/admin/ui/StatBand";
import type { CampaignTemplate } from "@/data/campaign-templates";
import type { Campaign } from "@/lib/campaign-storage";
import CampaignComposer from "./CampaignComposer";
import CampaignHistory from "./CampaignHistory";
import CampaignSend, { type Preview } from "./CampaignSend";

type Tally = { sent: number; failed: number; skipped: number };
type Doing = "open" | "save" | "preview" | "send";
/** Where a problem shows: by the save button, by the send button, or above the page. */
type Problem = { at: "save" | "send" | "top"; text: string; action?: "preview" | "history" };

const JSON_HEADERS = { "Content-Type": "application/json" };

export default function CampaignsPage({ locale }: { locale: string }) {
  const t = useTranslations("admin_campaigns");
  const [bodyEs, setBodyEs] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [draftId, setDraftId] = useState<string | null>(null);
  /** The text the server holds, which is what would go out. Null when there is none, or it can't be told. */
  const [saved, setSaved] = useState<{ bodyEs: string; bodyEn: string } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [doing, setDoing] = useState<Doing | null>(null);
  const [testing, setTesting] = useState(false);
  const [testOutcome, setTestOutcome] = useState<Outcome | null>(null);
  /** The mass send got no answer: it may be going out right now. */
  const [unsure, setUnsure] = useState(false);
  const [result, setResult] = useState<Tally | null>(null);
  const [history, setHistory] = useState<Campaign[] | null>(null);
  const [historyFailed, setHistoryFailed] = useState(false);
  // State arrives a beat late: two presses in the same instant would do it twice.
  const inFlight = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const dirty = draftId !== null && (!saved || bodyEs.trim() !== saved.bodyEs.trim() || bodyEn.trim() !== saved.bodyEn.trim());

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/campaigns");
      if (!res.ok) throw new Error(String(res.status));
      setHistory(((await res.json()) as { campaigns?: Campaign[] }).campaigns ?? []);
      setHistoryFailed(false);
    } catch {
      setHistoryFailed(true);
    }
  }, []);
  useEffect(() => { void loadHistory(); }, [loadHistory]);
  useEffect(() => { if (result) resultRef.current?.focus(); }, [result]);

  /** One thing at a time. */
  async function run(what: Doing, work: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setDoing(what);
    setProblem(null);
    try { await work(); } finally { inFlight.current = false; setDoing(null); }
  }

  const keep = (c: Campaign) => setSaved({ bodyEs: c.bodyEs, bodyEn: c.bodyEn });

  /** The server's preview of a saved draft; returns the draft as stored. */
  async function loadPreview(id: string): Promise<Campaign> {
    const res = await fetch(`/api/admin/campaigns/${id}`);
    if (!res.ok) throw new Error(String(res.status));
    const { campaign, ...seen } = (await res.json()) as Preview & { campaign: Campaign };
    setPreview(seen);
    keep(campaign);
    return campaign;
  }
  async function previewSaved(id: string) {
    try {
      await loadPreview(id);
    } catch {
      setPreview(null);
      setProblem({ at: "save", text: t("saved_no_preview"), action: "preview" });
    }
  }

  /** Brings a draft saved earlier back into the composer, ready to edit, test or send. */
  const openDraft = (id: string) => run("open", async () => {
    setResult(null); setTestOutcome(null);
    try {
      const campaign = await loadPreview(id);
      setDraftId(campaign.id);
      setBodyEs(campaign.bodyEs);
      setBodyEn(campaign.bodyEn);
      setUnsure(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setProblem({ at: "top", text: t("open_failed") });
    }
  });

  /** Creates the draft or updates it: saving again never leaves a second one. */
  const saveDraft = () => run("save", async () => {
    setResult(null); setTestOutcome(null);
    let id = draftId;
    try {
      const res = await fetch(id ? `/api/admin/campaigns/${id}` : "/api/admin/campaigns", {
        method: id ? "PATCH" : "POST", headers: JSON_HEADERS, body: JSON.stringify({ bodyEs, bodyEn }),
      });
      if (res.status === 409) {
        // That campaign can't be changed any more: let go of it, so the text can be saved as another one.
        setDraftId(null); setSaved(null); setPreview(null); setUnsure(false);
        setProblem({ at: "save", text: t("save_locked"), action: "history" });
        void loadHistory();
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const { campaign } = (await res.json()) as { campaign: Campaign };
      id = campaign.id;
      setDraftId(id);
      keep(campaign);
      setUnsure(false); // only a draft that never went out can be saved
    } catch {
      // It may have been saved or not: until the next save, nobody knows what would go out.
      setSaved(null);
      setProblem({ at: "save", text: t("save_failed") });
      return;
    }
    await previewSaved(id);
    void loadHistory();
  });

  function testError(code: string): string {
    switch (code) {
      case "no_credentials": return t("err_no_credentials");
      case "sms_disabled": return t("err_sms_disabled");
      case "invalid_number": return t("err_invalid_number");
      default: return t("err_test_failed");
    }
  }

  async function sendTest(to: string, language: "es" | "en") {
    if (!draftId || dirty || inFlight.current) return;
    inFlight.current = true;
    setTesting(true); setTestOutcome(null);
    try {
      const res = await fetch(`/api/admin/campaigns/${draftId}/test`, {
        method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ to: to || undefined, locale: language }),
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      setTestOutcome(d.ok ? { ok: true, text: t("test_ok") } : { ok: false, text: testError(d.error ?? "") });
    } catch {
      setTestOutcome({ ok: false, text: t("err_test_failed") });
    } finally {
      inFlight.current = false;
      setTesting(false);
    }
  }

  function sendAll() {
    if (!draftId || !preview || dirty || unsure || inFlight.current) return;
    if (!window.confirm(t("confirm_send", { count: preview.recipientCount }))) return;
    void run("send", async () => {
      let tally: Tally;
      try {
        const res = await fetch(`/api/admin/campaigns/${draftId}/send`, { method: "POST" });
        // Signed out, or no such draft: it never started.
        if (res.status === 401 || res.status === 404) { setProblem({ at: "send", text: t("send_refused") }); return; }
        const d = (await res.json()) as Tally & { ok?: boolean };
        if (!d.ok) throw new Error(String(res.status));
        tally = d;
      } catch {
        // Sending takes minutes, and a cut connection doesn't stop it.
        setUnsure(true);
        setProblem({ at: "send", text: t("send_unknown"), action: "history" });
        void loadHistory();
        return;
      }
      setDraftId(null); setPreview(null); setSaved(null); setBodyEs(""); setBodyEn(""); setTestOutcome(null);
      // The server never sends a campaign twice: the second time it answers that nothing went out.
      if (tally.sent + tally.failed + tally.skipped === 0) setProblem({ at: "top", text: t("already_sent"), action: "history" });
      else setResult(tally);
      void loadHistory();
    });
  }

  function pickTemplate(template: CampaignTemplate) {
    setBodyEs(template.bodyEs); setBodyEn(template.bodyEn);
    setProblem(null); setTestOutcome(null); setResult(null);
  }

  function showHistory() {
    void loadHistory();
    document.getElementById("campaign-history")?.scrollIntoView?.({ behavior: "smooth" });
  }

  const notice = (at: Problem["at"]) => problem?.at === at && (
    <Notice action={problem.action && (
      <AdminButton onClick={() => (problem.action === "history" ? showHistory() : draftId && void run("preview", () => previewSaved(draftId)))}>
        {t(problem.action === "history" ? "see_history" : "retry")}
      </AdminButton>
    )}>{problem.text}</Notice>
  );
  const busy = doing !== null || testing;

  return (
    <div className="mx-auto max-w-[1216px] space-y-6">
      <PageHeading title={t("title")} description={t("intro")} />
      {notice("top")}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <CampaignComposer locale={locale} bodyEs={bodyEs} bodyEn={bodyEn} onBodyEs={setBodyEs} onBodyEn={setBodyEn}
          onPick={pickTemplate} onSave={() => void saveDraft()} hasDraft={draftId !== null} saveNext={draftId === null || dirty}
          saving={doing === "save"} busy={busy} locked={doing === "send"}>
          {notice("save")}
        </CampaignComposer>
        {draftId && preview ? (
          <CampaignSend preview={preview} hasEnglish={!!saved?.bodyEn.trim()} dirty={dirty} unsure={unsure} sending={doing === "send"} busy={busy}
            testing={testing} testOutcome={testOutcome} onTest={(to, language) => void sendTest(to, language)} onSend={sendAll}>
            {notice("send")}
          </CampaignSend>
        ) : (
          <Card className="space-y-3 sm:py-5">
            <SectionTitle title={t("preview_section")} />
            <p className="text-[15px] text-mute-600">{t("preview_first")}</p>
          </Card>
        )}
      </div>
      {result && (
        <div ref={resultRef} tabIndex={-1} role="status" className="space-y-3 rounded-admin-card outline-none">
          <SectionTitle title={t("result_title")} />
          <StatBand items={[
            { id: "sent", label: t("result_sent_label"), value: String(result.sent) },
            { id: "failed", label: t("result_failed_label"), value: String(result.failed) },
            { id: "skipped", label: t("result_skipped_label"), value: String(result.skipped) },
          ]} />
        </div>
      )}
      <CampaignHistory campaigns={history} locale={locale} failed={historyFailed} busy={busy} onRetry={() => void loadHistory()} onOpenDraft={(id) => void openDraft(id)} />
    </div>
  );
}
