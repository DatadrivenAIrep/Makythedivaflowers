"use client";
import Image from "next/image";
import type { Icon } from "@phosphor-icons/react";
import {
  WhatsappLogo, ArrowsClockwise, Check, CheckCircle,
  Package, Truck, ArrowRight, Phone, Clock, MapPin, Flower,
} from "@phosphor-icons/react/dist/ssr";
import { useTranslations, useLocale } from "next-intl";
import Card from "@/components/admin/ui/Card";
import StatusTag from "@/components/admin/ui/StatusTag";
import { PAYMENT_TONE, PENDING_REASON_TONE, TONE_TEXT } from "@/components/admin/ui/status-tones";
import { resolveLine, firstThumb } from "./product-lookup";
import { formatClock } from "@/lib/format";
import { money } from "@/components/admin/ui/money";
import AdminButton from "./AdminButton";
import type { Order } from "@/types/order";
import type { PendingReason } from "@/lib/order-queue";
import { localYmd } from "@/lib/format-datetime";

type Translator = (key: string) => string;

export type PendingActionId =
  | "open" | "whatsapp" | "call" | "resend_link" | "mark_paid"
  | "advance_preparing" | "advance_out" | "advance_delivered";

type Props = {
  order: Order;
  reason: PendingReason;
  onOpen: (orderId: string) => void;
  onAction: (orderId: string, action: PendingActionId) => void;
};

function recipientText(o: Order, t: Translator): string {
  if (o.fulfillment.method === "delivery") return `${o.fulfillment.address.city} ${o.fulfillment.address.zip}`;
  if (o.fulfillment.method === "pickup") return t("pickup_in_store");
  return t("in_store");
}

function whenText(o: Order, t: Translator, to: Translator, locale: string): string {
  if (o.fulfillment.method === "in-store") return t("now");
  const w = o.fulfillment.window;
  const prefix = w.date === localYmd() ? t("today_button")
    : new Date(`${w.date}T12:00:00`).toLocaleDateString(locale === "en" ? "en-US" : "es-US", { weekday: "short", day: "numeric", month: "short" });
  const when = formatClock(w.time, locale === "en" ? "en" : "es") ?? to("slot." + w.slot);
  return `${prefix} · ${when}`;
}

type ActionDef = {
  id: PendingActionId; label: string; icon: Icon;
  variant: "primary" | "secondary";
};

function actionsFor(reason: PendingReason, t: Translator): ActionDef[] {
  switch (reason) {
    case "delivery_today_unpaid":
    case "pickup_today_unpaid":
    case "intake_unpaid_stale":
      return [
        { id: "whatsapp", label: "WhatsApp", icon: WhatsappLogo, variant: "secondary" },
        { id: "resend_link", label: t("action_resend_link"), icon: ArrowsClockwise, variant: "secondary" },
        { id: "mark_paid", label: t("action_mark_paid"), icon: Check, variant: "primary" },
      ];
    case "delivery_today_undispatched":
      return [
        { id: "advance_preparing", label: t("action_prepare"), icon: Package, variant: "secondary" },
        { id: "advance_out", label: t("action_en_route"), icon: Truck, variant: "secondary" },
        { id: "advance_delivered", label: t("action_delivered"), icon: CheckCircle, variant: "primary" },
      ];
    case "web_unacknowledged":
      return [{ id: "open", label: t("action_open_detail"), icon: ArrowRight, variant: "primary" }];
  }
}

export default function PendingCard({ order, reason, onOpen, onAction }: Props) {
  const t = useTranslations("admin_dashboard");
  const to = useTranslations("admin_orders");
  const tl = useTranslations("admin_ledger");
  const locale = useLocale();
  const actions = actionsFor(reason, t);
  const thumb = firstThumb(order);
  const recipientPhone = order.fulfillment.recipient.phone;
  const first = order.lines.length > 0 ? resolveLine(order.lines[0]) : null;
  const itemName = first ? first.name + (order.lines.length > 1 ? ` + ${order.lines.length - 1} ${t("more")}` : "") : "—";
  const itemVariant = first?.variantLabel ?? null;
  const itemAddOns = first?.addOnLabels ?? [];
  // "Today" was decided on the server, whose clock may already be in tomorrow (New York's evening is
  // the next day in UTC). The word only appears when the order's own date agrees with this device.
  const isToday = order.fulfillment.method !== "in-store" && order.fulfillment.window.date === localYmd();
  const reasonKey = isToday ? reason : reason.replace("_today", "");
  const paymentText = order.paymentStatus === "paid" ? t("paid_dot")
    : (order.amountPaidCents ?? 0) > 0 ? t("deposit_dot", { amount: money(order.amountPaidCents ?? 0) })
    : t("payment_pending_dot");
  return (
    <Card
      className="p-0 sm:p-0"
      footer={
        <div className="flex flex-wrap gap-2">
          {actions.map((a) => (
            <AdminButton key={a.id} variant={a.variant} icon={a.icon} className={a.variant === "primary" ? "ml-auto" : ""}
              onClick={() => onAction(order.id, a.id)}>
              {a.label}
            </AdminButton>
          ))}
        </div>
      }
    >
      <div data-testid="pending-card-body" onClick={() => onOpen(order.id)}
        className="flex cursor-pointer flex-wrap gap-x-4 gap-y-3 px-4 py-4 sm:px-5 sm:py-[18px]">
        {thumb ? (
          <Image src={thumb} alt="" width={136} height={168} className="h-[84px] w-[68px] shrink-0 rounded-xl object-cover" />
        ) : (
          <span data-testid="no-photo" className="grid h-[84px] w-[68px] shrink-0 place-items-center rounded-xl bg-admin-neutral text-mute-500">
            <Flower size={26} aria-hidden />
          </span>
        )}
        <div className="min-w-0 flex-1 basis-44">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-mute-500">
            <StatusTag tone={PENDING_REASON_TONE[reason]}>{t(`reason_${reasonKey}`)}</StatusTag>
            <span>{tl(`source_${order.source.replace("-", "_")}`)} · #{order.id.slice(-6)}</span>
          </div>
          <h3 className="mt-1 text-lg font-bold leading-snug text-ink">
            {/* No handler of its own: the press bubbles up to the card, which opens the order. */}
            <button type="button" className="min-h-11 -my-2 text-left [overflow-wrap:anywhere] hover:underline">{order.fulfillment.recipient.name}</button>
          </h3>
          <p className="text-[15px] text-mute-600 [overflow-wrap:anywhere]">
            {itemName}{itemVariant && ` · ${itemVariant}`}
            {itemAddOns.length > 0 && <span className="text-admin-good-ink"> + {itemAddOns.join(", ")}</span>}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm text-mute-600">
            <span className="inline-flex items-center gap-1.5"><Clock size={15} aria-hidden className="text-mute-500" />{whenText(order, t, to, locale)}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={15} aria-hidden className="text-mute-500" />{recipientText(order, t)}</span>
            {recipientPhone && (
              <a href={`tel:${recipientPhone}`} onClick={(e) => e.stopPropagation()} className="-my-2 inline-flex min-h-11 items-center gap-1.5 underline decoration-ink/30 underline-offset-2">
                <Phone size={15} aria-hidden className="text-mute-500" />{recipientPhone}
              </a>
            )}
          </div>
        </div>
        <div className="flex w-full flex-row-reverse items-baseline justify-between gap-3 sm:w-auto sm:flex-col sm:items-end sm:justify-start sm:gap-0.5">
          <span className="font-display text-[26px] leading-tight text-ink sm:text-[28px]">{money(order.totals.totalCents)}</span>
          <span className={`text-[13px] font-bold ${TONE_TEXT[PAYMENT_TONE[order.paymentStatus]]}`}>{paymentText}</span>
        </div>
      </div>
    </Card>
  );
}
