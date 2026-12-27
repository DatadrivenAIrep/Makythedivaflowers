"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { WarningCircle, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import StatBand from "@/components/admin/ui/StatBand";
import DashboardShell from "./DashboardShell";
import OrderDetailDrawer from "./OrderDetailDrawer";
import DeliverSheet from "./DeliverSheet";
import PendingCard, { type PendingReason, type PendingActionId } from "./PendingCard";
import AdminButton from "./AdminButton";
import AttentionDrawer from "./AttentionDrawer";
import SmsInboxWidget from "./SmsInboxWidget";
import ReceivablesSection from "./ReceivablesSection";
import { unreadSmsTotal } from "./useUnreadSmsCount";
import { useDashboardPolling } from "./useDashboardPolling";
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
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  useEffect(() => { setMuted(localStorage.getItem("diva_dashboard_muted") === "1"); }, []);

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
  const newRequests = (attention?.items ?? []).filter((item) => item.kind === "inquiry" || item.kind === "contact");
  const unreadSms = (attention?.items ?? []).filter((item) => item.kind === "sms");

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
        const phone = order?.contact.phone.replace(/\D/g, "") ?? "";
        window.open(`https://wa.me/${phone}`, "_blank"); return;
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
        smsUnread={unreadSmsTotal(attention)}
      >
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            <WarningCircle size={18} weight="fill" />
            <span>{t("offline_notice")}</span>
            <AdminButton variant="danger" className="ml-auto" onClick={() => { void refresh(); }}>{t("retry")}</AdminButton>
          </div>
        )}
        <StatBand items={[{ id: "deliveries", label: t("nav_run_sheet"), value: String(deliveriesToday ?? "—") }]} />
        <SmsInboxWidget locale={locale} items={unreadSms} />

        <section className="mb-6">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink/60">
            {t("new_requests")} · {newRequests.length}
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? t("unmute") : t("mute")}
              className="ml-auto text-base"
            >
              {muted ? "🔇" : "🔔"}
            </button>
          </h2>
          {newRequests.length === 0 ? (
            <p className="rounded-lg border border-ink/10 bg-white p-4 text-sm text-ink/60">
              {t("no_new_requests")}
            </p>
          ) : (
            <ul className="space-y-2">
              {newRequests.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setAttnId(item.id)}
                    className="w-full rounded-lg border border-ink/10 bg-white p-3 text-left text-sm hover:bg-ink/5"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mb-6">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink/60">
            {t("pending")} · {queue.length}
          </h2>
          {queue.length === 0 ? (
            <p className="flex items-center gap-1.5 rounded-lg border border-ink/10 bg-white p-4 text-sm text-ink/60">
              <CheckCircle size={18} weight="fill" className="text-success" /> {t("all_caught_up")}
            </p>
          ) : (
            <ul className="space-y-2">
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

        <ReceivablesSection locale={locale} version={receivablesVersion} onOpen={(id) => setDrawerOrderId(id)} />

        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink/60">
            {t("feed")} · {feed.length} {t("events")}
          </h2>
          <ul className="divide-y divide-ink/5 rounded border border-ink/10 bg-white">
            {feed.map((e, i) => (
              <li
                key={`${e.orderId}-${e.kind}-${i}`}
                className="cursor-pointer px-3 py-2 text-sm hover:bg-ink/5"
                onClick={() => setDrawerOrderId(e.orderId)}
              >
                <span className="text-ink/60">{timeOf(e.at)}</span> — {e.label}
              </li>
            ))}
            {feed.length === 0 && <li className="px-3 py-2 text-sm text-ink/50">{t("no_recent_activity")}</li>}
          </ul>
        </section>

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
