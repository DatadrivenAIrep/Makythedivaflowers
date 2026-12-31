"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FormField } from "@/components/ui/form/FormField";
import { TextInput } from "@/components/ui/form/TextInput";
import { FormSubmit } from "@/components/ui/form/FormSubmit";
import { SITE } from "@/data/site";
import { formatPhoneUS } from "@/lib/format";
import { partnerPhone10 } from "@/lib/partner-phone";
import type { Locale } from "@/types/locale";

// Inline, with its height in padding: as a box of its own, the period after it can drop to the next line.
const HELP_LINK = "whitespace-nowrap py-3.5 text-ink underline underline-offset-4";

type Failure = "error_phone" | "error_code" | "error_limited" | "error_offline" | "error_server";

/** null when the shop said yes. */
async function post(path: string, body: unknown): Promise<Failure | null> {
  let res: Response;
  try {
    res = await fetch(`/api/partners/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return "error_offline";
  }
  if (res.ok) return null;
  return res.status === 429 ? "error_limited" : res.status === 401 ? "error_code" : "error_server";
}

type Props = {
  locale: Locale;
  next: string | null;
  /** The number the shop's texts come from, when it is set. */
  textsFrom: string | null;
};

export function PartnerSignIn({ locale, next, textsFrom }: Props) {
  const t = useTranslations("partner_portal.sign_in");
  const router = useRouter();
  const [stage, setStage] = useState<"phone" | "code">("phone");
  const [cameBack, setCameBack] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [resent, setResent] = useState(false);
  // An object, so that the same failure twice takes the focus twice.
  const [failure, setFailure] = useState<{ key: Failure } | null>(null);
  const [sending, setSending] = useState(false);
  const [entering, startEntering] = useTransition();
  const inFlight = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const busy = sending || entering;

  useEffect(() => {
    if (failure) errorRef.current?.focus();
  }, [failure]);

  /** One request at a time: a second tap can land before the button is disabled. */
  async function send(path: string, body: unknown, onYes: () => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setFailure(null);
    setResent(false);
    const key = await post(path, body);
    inFlight.current = false;
    setSending(false);
    if (key) setFailure({ key });
    else onYes();
  }

  function requestCode(e: React.FormEvent) {
    e.preventDefault();
    // The server never says that a number is unusable, so a typo is caught here.
    if (!partnerPhone10(phone)) return setFailure({ key: "error_phone" });
    void send("request-code", { phone, locale }, () => setStage("code"));
  }

  function resend() {
    void send("request-code", { phone, locale }, () => {
      setCode("");
      setResent(true);
      codeRef.current?.focus();
    });
  }

  function submitCode(e: React.FormEvent) {
    e.preventDefault();
    void send("verify", { phone, code }, () =>
      startEntering(() => {
        // Back to this same page: the server knows which homes are theirs.
        router.replace(`/${locale}/partners${next ? `?next=${encodeURIComponent(next)}` : ""}`);
        router.refresh();
      }),
    );
  }

  const error = failure && (
    <p ref={errorRef} id="partner-error" role="alert" tabIndex={-1} className="text-base leading-relaxed text-error outline-none">
      {t(failure.key)}
    </p>
  );
  const quiet =
    "inline-flex min-h-11 items-center text-base text-ink/75 underline underline-offset-4 hover:text-ink disabled:opacity-60";

  if (stage === "phone") {
    return (
      <form key="phone" onSubmit={requestCode} noValidate className="space-y-6">
        <p className="text-base leading-relaxed text-ink/75">{t("intro")}</p>
        <FormField label={t("phone_label")} htmlFor="partner-phone">
          <TextInput
            id="partner-phone"
            type="tel"
            autoComplete="tel"
            autoFocus={cameBack}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            readOnly={busy}
            aria-invalid={failure?.key === "error_phone"}
            aria-describedby={failure ? "partner-error" : undefined}
            className="text-lg"
          />
        </FormField>
        {error}
        <FormSubmit disabled={busy}>{busy ? t("sending") : t("submit_phone")}</FormSubmit>
      </form>
    );
  }

  return (
    <form key="code" onSubmit={submitCode} noValidate className="space-y-6">
      <p id="partner-sent" role={resent ? "status" : undefined} className="text-base leading-relaxed text-ink/75">
        {t(resent ? "code_resent" : "code_sent", { phone })}
      </p>
      <FormField label={t("code_label")} htmlFor="partner-code">
        <TextInput
          ref={codeRef}
          id="partner-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          value={code}
          // No maxLength: it would cut a pasted "123 456" before the space goes.
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          readOnly={busy}
          aria-invalid={failure?.key === "error_code"}
          aria-describedby={failure ? "partner-error" : "partner-sent"}
          className="text-2xl tracking-[0.3em]"
        />
      </FormField>
      {error}
      <FormSubmit disabled={busy || code.length !== 6}>{busy ? t("sending") : t("submit_code")}</FormSubmit>
      <div className="flex flex-wrap gap-x-6">
        <button type="button" onClick={resend} disabled={busy} className={quiet}>
          {t("resend")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setStage("phone");
            setCameBack(true);
            setCode("");
            setResent(false);
            setFailure(null);
          }}
          className={quiet}
        >
          {t("change_number")}
        </button>
      </div>
      <p className="text-base leading-relaxed text-ink/75">
        {t.rich("help", {
          from: textsFrom ? formatPhoneUS(textsFrom) : "none",
          sms: (chunks) => (
            <a href={`sms:${textsFrom}`} className={HELP_LINK}>{chunks}</a>
          ),
          phone: SITE.phoneDisplay,
          tel: (chunks) => (
            <a href={SITE.phoneHref} className={HELP_LINK}>{chunks}</a>
          ),
        })}
      </p>
    </form>
  );
}
