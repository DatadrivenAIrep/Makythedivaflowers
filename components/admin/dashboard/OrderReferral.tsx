"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import { Select } from "@/components/admin/ui/Field";
import Notice from "@/components/admin/ui/Notice";
import ConfirmDialog, { type Ask } from "@/components/admin/funeral-homes/ConfirmDialog";
import { errorKey } from "@/components/admin/funeral-homes/errors";
import { TONE_FILL } from "@/components/admin/ui/status-tones";
import { neverEarns } from "@/lib/commission";
import type { ReferralState, ReferralView } from "@/lib/referral-storage";
import type { PartnerStatus } from "@/types/funeral-partner";
import type { Order } from "@/types/order";
import AdminButton from "./AdminButton";

type Home = { id: string; name: string; partnerStatus: PartnerStatus };
type Props = {
  order: Order;
  referral: ReferralView | null;
  state: ReferralState | null;
  /** Reads the order again. */
  onChanged: () => Promise<void>;
};

const WARNING = `rounded-xl px-3 py-2 text-sm font-bold ${TONE_FILL.attention}`;

export default function OrderReferral(props: Props) {
  const { order } = props;
  // Neither earns a commission.
  if (order.source === "event" || order.houseAccountId || order.paymentMethod === "house-account") return null;
  return <Referral {...props} />;
}

function Referral({ order, referral, state, onChanged }: Props) {
  const t = useTranslations("admin_order_referral");
  const th = useTranslations("admin_funeral_homes");
  /** null while loading. */
  const [homes, setHomes] = useState<Home[] | null>(null);
  const [failedList, setFailedList] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<Ask | null>(null);
  // State arrives a beat late: a second press in the same instant would answer twice.
  const inFlight = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/admin/funeral-homes", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const { homes: list } = (await res.json()) as { homes?: Home[] };
        if (!cancelled) { setHomes(list ?? []); setFailedList(false); }
      } catch {
        if (!cancelled) setFailedList(true);
      }
    })();
    return () => { cancelled = true; };
  }, [attempt]);

  async function refer(homeId: string | null) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/referral`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ homeId, via: "confirmed" }),
      });
      if (!res.ok) setError(th(await errorKey(res)));
      else await onChanged();
    } catch {
      setError(t("no_answer"));
      // It may have been saved: show what the server has.
      await onChanged().catch(() => {});
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const directorHomeId = state?.directorHomeId ?? null;
  const earns = !neverEarns(order);

  function pick(homeId: string | null) {
    if (!referral || (referral.via !== "director" && referral.homeId !== directorHomeId)) return void refer(homeId);
    const { homeName: name } = referral;
    setAsking({
      title: t("change_title"),
      confirm: t("change_yes"),
      dismiss: t("change_no"),
      danger: true,
      body: (<><p>{t("change_about", { name })}</p>{earns && <p>{t("change_loses", { name })}</p>}</>),
      run: async () => { if (inFlight.current) return; await refer(homeId); setAsking(null); },
    });
  }

  const suggested = !referral && state?.suggestedHomeId ? homes?.find((h) => h.id === state.suggestedHomeId) : undefined;
  const offered = (homes ?? []).filter((h) => h.partnerStatus === "active" || h.id === referral?.homeId || h.id === directorHomeId);
  // A shop with no partners, or still loading, gets no empty box.
  if (!referral && !failedList && offered.length === 0 && !suggested) return null;
  // The director put it together, so nothing is left to confirm, unless the home seems to have paid for it itself.
  const sentByDirector = referral?.via === "director" && !(referral.buyerLooksLikeHome && !state?.confirmedByShop);
  const unconfirmed = !!referral && state?.confirmedByShop === false && !sentByDirector;
  // Nobody has said yet, or it could not be read: that is not the same as a saved «No».
  const unanswered = !referral && (!state || !!state.suggestedHomeId);

  return (
    <section aria-label={t("title")}>
      <Card className="space-y-3 text-[15px] text-ink">
        <h3 className="font-display text-lg font-medium leading-tight">{t("title")}</h3>
        {referral && <p className="font-medium [overflow-wrap:anywhere]">{sentByDirector ? `${t("sent_by_director", { name: referral.homeName })}${earns ? ` ${t("earns_commission")}` : ""}` : t("referred_by", { name: referral.homeName, via: th(`via_${referral.via}`) })}</p>}
        {referral?.buyerLooksLikeHome && !state?.confirmedByShop && <p className={WARNING}>{t("buyer_is_home")}</p>}
        {state?.inStatement && <p className={WARNING}>{t("month_closed")}</p>}
        {unconfirmed && (
          <AdminButton disabled={busy} onClick={() => void refer(referral.homeId)}>{t("confirm")}</AdminButton>
        )}
        {suggested && (
          <div className="space-y-2">
            <p className="[overflow-wrap:anywhere]">{t("suggested", { name: suggested.name })}</p>
            <div className="flex flex-wrap gap-2">
              <AdminButton disabled={busy} onClick={() => void refer(suggested.id)}>{t("yes")}</AdminButton>
              <AdminButton disabled={busy} onClick={() => void refer(null)}>{th("no")}</AdminButton>
            </div>
          </div>
        )}
        {error && <Notice>{error}</Notice>}
        {failedList
          ? <Notice action={<AdminButton onClick={() => setAttempt((n) => n + 1)}>{th("retry")}</AdminButton>}>{t("list_failed")}</Notice>
          : homes && (
            <Select label={t("pick")} value={referral?.homeId ?? (unanswered ? "?" : "")} disabled={busy} onChange={(e) => pick(e.target.value || null)}>
              {unanswered && <option value="?" disabled>{t("not_answered")}</option>}
              <option value="">{t("nobody")}</option>
              {offered.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </Select>
          )}
        {asking && <ConfirmDialog ask={asking} busy={busy} onClose={() => setAsking(null)} />}
      </Card>
    </section>
  );
}
