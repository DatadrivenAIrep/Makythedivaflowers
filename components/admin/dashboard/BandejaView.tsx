"use client";
import { whatsappHref } from "@/lib/format";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellSlash, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import EmptyState from "@/components/admin/ui/EmptyState";
import Notice from "@/components/admin/ui/Notice";
import PageHeading from "@/components/admin/ui/PageHeading";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatBand from "@/components/admin/ui/StatBand";
import DashboardShell from "./DashboardShell";
import OrderDetailDrawer from "./OrderDetailDrawer";
import DeliverSheet from "./DeliverSheet";
import PendingCard, { type PendingActionId } from "./PendingCard";
import NewRequests from "./NewRequests";
import ActivityFeed from "./ActivityFeed";
import { money } from "@/components/admin/ui/money";
import AdminButton from "./AdminButton";
import AttentionDrawer from "./AttentionDrawer";
import SmsInboxWidget from "./SmsInboxWidget";
import ReceivablesSection from "./ReceivablesSection";
import { unreadSmsTotal } from "./useUnreadSmsCount";
import { useDashboardPolling } from "./useDashboardPolling";
import type { PendingReason } from "@/lib/order-queue";
import type { Order } from "@/types/order";

function timeOf(ts: string): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function BandejaView({ locale }: { locale: string }) {
  const t = useTranslations("admin_dashboard");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const [drawerOrderId, setDrawerOrderId] = useState<string | null>(null);
  const [attnId, setAttnId] = useState<string | null>(null);
  const [delivering, setDelivering] = useState<Order | null>(null);
  // Bumped whenever balances may have changed, so "Por cobrar" reloads.
  const [receivablesVersion, setReceivablesVersion] = useState(0);
  const bumpReceivables = () => setReceivablesVersion((v) => v + 1);
  // null until "Por cobrar" loads: a $0.00 there would read as "nobody owes".
  const [owedCents, setOwedCents] = useState<number | null>(null);
  // The server may already be in tomorrow, so the date is only written in the browser.
  const [inBrowser, setInBrowser] = useState(false);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  useEffect(() => { setInBrowser(true); setMuted(localStorage.getItem("diva_dashboard_muted") === "1"); }, []);

  function toggleMute() {
    setMuted((m) => {
      const next = !m;
      localStorage.setItem("diva_dashboard_muted", next ? "1" : "0");
      return next;
    });
  }

  function playChime() {
    if (mutedRef.current) return;
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = 0;
    a.play().catch(() => {});
  }

  function flashTitle(count: number) {
    const original = document.title;
    let on = true;
    let ticks = 0;
    const interval = setInterval(() => {
      document.title = on ? `(${count}) Diva · Bandeja` : original;
      on = !on;
      if (++ticks >= 10) { clearInterval(interval); document.title = original; }
    }, 500);
  }

  const onNewItem = useCallback((ids: string[]) => {
    playChime();
    flashTitle(ids.length);
  }, []);

  const { queue, feed, attention, deliveriesToday, lastUpdated, error, refresh } = useDashboardPolling({ onNewItem });
  // SMS replies get their own card; orders have the pending queue below.
  const newRequests = (attention?.items ?? []).filter((item) => item.kind === "inquiry" || item.kind === "contact" || item.kind === "partner_request");
  const unreadSms = (attention?.items ?? []).filter((item) => item.kind === "sms");

  const smsTotal = unreadSmsTotal(attention);
  const loaded = lastUpdated !== null;

  function unlockAudio() {
    if (audioUnlockedRef.current) return;
    const a = audioRef.current;
    if (!a) return;
    const wasMuted = a.muted;
    a.muted = true;
    a.play().then(() => { a.pause(); a.muted = wasMuted; audioUnlockedRef.current = true; }).catch(() => {});
  }

  async function onAction(orderId: string, action: PendingActionId) {
    switch (action) {
      case "open": setDrawerOrderId(orderId); return;
      case "whatsapp": {
        const order = queue.find((q) => q.orderId === orderId)?.order as Order | undefined;
        window.open(whatsappHref(order?.contact.phone ?? ""), "_blank"); return;
      }
      case "call": {
        const order = queue.find((q) => q.orderId === orderId)?.order as Order | undefined;
        window.location.href = `tel:${order?.contact.phone}`; return;
      }
      case "resend_link":
        await fetch(`/api/admin/orders/${orderId}/resend`, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: "payment_link" }),
        });
        await refresh(); return;
      case "mark_paid":
        await fetch(`/api/admin/orders/${orderId}/payment`, {
          method: "PATCH", headers: { "content-type": "application/json" },
          body: JSON.stringify({ method: "cash" }), // default; drawer can offer a picker later
        });
        bumpReceivables();
        await refresh(); return;
      case "advance_delivered": {
        const order = queue.find((q) => q.orderId === orderId)?.order as Order | undefined;
        if (order?.fulfillment.method === "delivery") { setDelivering(order); return; }
        await fetch(`/api/admin/orders/${orderId}/fulfillment`, {
          method: "PATCH", headers: { "content-type": "application/json" },
          body: JSON.stringify({ status: "delivered" }),
        });
        await refresh(); return;
      }
      case "advance_preparing":
      case "advance_out": {
        const status = action === "advance_preparing" ? "preparing" : "out-for-delivery";
        await fetch(`/api/admin/orders/${orderId}/fulfillment`, {
          method: "PATCH", headers: { "content-type": "application/json" },
          body: JSON.stringify({ status }),
        });
        await refresh(); return;
      }
    }
  }

  return (
    <div onPointerDown={unlockAudio}>
      <audio ref={audioRef} src="/sounds/new-order.mp3" preload="auto" />
      <DashboardShell
        locale={locale}
        lastUpdated={lastUpdated ? timeOf(lastUpdated) : undefined}
        onRefresh={() => { void refresh(); bumpReceivables(); }}
        smsUnread={smsTotal}
      >
        <div className="mx-auto max-w-[1152px] pb-8 pt-2 sm:pt-4">
          {error && (
            <div className="mb-5">
              <Notice action={<AdminButton variant="secondary" onClick={() => { void refresh(); bumpReceivables(); }}>{t("retry")}</AdminButton>}>
                {t("offline_notice")}
              </Notice>
            </div>
          )}

          <div className="mb-6 grid gap-4 lg:mb-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,620px)] lg:items-end lg:gap-6">
            <PageHeading
              title={t("nav_bandeja")}
              eyebrow={inBrowser
                ? new Date().toLocaleDateString(locale === "en" ? "en-US" : "es-US", { weekday: "long", day: "numeric", month: "long" })
                : "\u00a0"}
              actions={
                <button type="button" onClick={toggleMute} aria-label={muted ? t("unmute") : t("mute")} title={muted ? t("unmute") : t("mute")}
                  className="grid size-11 place-items-center rounded-full border border-ink/15 bg-white text-ink transition-colors hover:bg-mute-100/60">
                  {muted ? <BellSlash size={20} aria-hidden /> : <Bell size={20} aria-hidden />}
                </button>
              }
            />
            <StatBand items={[
              { id: "pending", label: t("pending"), value: loaded ? String(queue.length) : "—" },
              { id: "deliveries", label: t("nav_run_sheet"), value: String(deliveriesToday ?? "—") },
              { id: "receivables", label: t("receivables"), value: owedCents === null ? "—" : money(owedCents) },
              { id: "messages", label: t("stat_messages"), value: attention ? String(smsTotal) : "—", highlight: smsTotal > 0 },
            ]} />
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-6">
            <section className="space-y-3">
              <SectionTitle large title={t("pending")} note={queue.length > 0 ? `${queue.length} · ${t("pending_hint")}` : undefined} />
              {queue.length === 0 ? (
                <Card><EmptyState icon={CheckCircle} loaded={loaded}>{t("all_caught_up")}</EmptyState></Card>
              ) : (
                <ul className="space-y-3">
                  {queue.map((item) => (
                    <li key={item.orderId}>
                      <PendingCard
                        order={item.order as Order}
                        reason={item.reason as PendingReason}
                        onOpen={(id) => setDrawerOrderId(id)}
                        onAction={onAction}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="min-w-0 space-y-4">
              <SmsInboxWidget locale={locale} items={unreadSms} loaded={loaded} />
              <NewRequests locale={locale} items={newRequests} loaded={loaded} onOpen={setAttnId} />
              <ReceivablesSection locale={locale} version={receivablesVersion} onOpen={(id) => setDrawerOrderId(id)} onTotal={setOwedCents} />
              <ActivityFeed events={feed} loaded={loaded} timeOf={timeOf} onOpen={setDrawerOrderId} />
            </div>
          </div>
        </div>

        {drawerOrderId && (
          <OrderDetailDrawer
            orderId={drawerOrderId}
            onClose={() => { setDrawerOrderId(null); bumpReceivables(); }}
            onChanged={() => { void refresh(); bumpReceivables(); }}
          />
        )}
        {delivering && (
          <DeliverSheet
            order={delivering}
            onClose={() => setDelivering(null)}
            onDelivered={() => { setDelivering(null); void refresh(); }}
          />
        )}
        {attnId && (
          <AttentionDrawer id={attnId} onClose={() => { setAttnId(null); void refresh(); }} />
        )}
      </DashboardShell>
    </div>
  );
}
