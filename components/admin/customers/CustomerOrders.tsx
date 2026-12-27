"use client";
import { useTranslations } from "next-intl";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import EmptyState from "@/components/admin/ui/EmptyState";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { PAYMENT_TONE } from "@/components/admin/ui/status-tones";
import { formatDate } from "@/lib/format-datetime";
import type { Order } from "@/types/order";
import ProfileCard from "./ProfileCard";

const itemCount = (o: Order) => o.lines.reduce((n, l) => n + l.qty, 0);

export default function CustomerOrders({ orders, locale, onOpen }: { orders: Order[]; locale: string; onOpen: (id: string) => void }) {
  const t = useTranslations("admin_customers");
  return (
    <ProfileCard title={t("order_history")}>
      {orders.length === 0 ? <EmptyState>{t("no_orders")}</EmptyState> : (
        <ul className="-my-1 divide-y divide-admin-line">
          {orders.map((o) => (
            <li key={o.id}>
              <button type="button" onClick={() => onOpen(o.id)}
                className="flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-left text-[15px] transition-colors hover:bg-admin-soft focus-visible:outline-2 focus-visible:outline-rouge">
                <span className="font-bold text-ink">#{o.orderNumber ?? o.id.slice(-6)}</span>
                <span className="text-mute-600">{formatDate(o.createdAt, locale)}</span>
                <span className="text-mute-600">{t("items_count", { count: itemCount(o) })}</span>
                <span className="ml-auto flex items-center gap-3">
                  <StatusTag tone={PAYMENT_TONE[o.paymentStatus]}>{t(`pay_${o.paymentStatus}`)}</StatusTag>
                  <span className="font-display text-xl">{money(o.totals.totalCents)}</span>
                  <CaretRight size={16} aria-hidden className="shrink-0 text-mute-500" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </ProfileCard>
  );
}
