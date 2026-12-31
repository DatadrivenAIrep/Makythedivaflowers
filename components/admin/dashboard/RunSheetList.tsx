"use client";
import { Truck, CheckCircle, Phone, NavigationArrow, Camera } from "@phosphor-icons/react/dist/ssr";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import OrderThumb from "@/components/admin/ui/OrderThumb";
import SectionTitle from "@/components/admin/ui/SectionTitle";
import StatusTag from "@/components/admin/ui/StatusTag";
import { money } from "@/components/admin/ui/money";
import { paymentFace } from "@/components/admin/ui/payment-face";
import { FULFILLMENT_TONE, TONE_TEXT } from "@/components/admin/ui/status-tones";
import AdminButton from "./AdminButton";
import { firstThumb, resolveLine } from "./product-lookup";
import { deliveryZoneRank, findDeliveryZoneByZip } from "@/lib/delivery-zones";
import { mapsDirectionsUrl } from "@/lib/maps-url";
import { groupRunSheetByZone } from "@/lib/run-sheet-zones";
import { formatClock } from "@/lib/format";
import { streetLine } from "@/lib/address-key";
import type { Order } from "@/types/order";

const SLOT_ORDER = ["morning", "midday", "afternoon", "evening"] as const;

function itemsLine(o: Order): string {
  if (o.lines.length === 0) return "—";
  return o.lines.map((l) => {
    const r = resolveLine(l);
    const v = r.variantLabel ? ` (${r.variantLabel})` : "";
    return `${r.name}${v} ×${r.qty}`;
  }).join(", ");
}

function addonsLine(o: Order): string[] {
  return o.lines.flatMap((l) => resolveLine(l).addOnLabels);
}

// Zip of a delivery order, or "" for non-delivery (which never reaches here).
function deliveryZip(o: Order): string {
  return o.fulfillment.method === "delivery" ? o.fulfillment.address.zip : "";
}

type Advance = (orderId: string, status: "out-for-delivery" | "delivered") => void;

type RowProps = {
  o: Order;
  lang: "en" | "es";
  onOpen: (orderId: string) => void;
  onAdvance: Advance;
  hasPhoto: boolean;
};

// One delivery card with its actions. Shared by both views (by time / by zone)
// so per-order rendering never drifts between them.
function RunSheetRow({ o, lang, onOpen, onAdvance, hasPhoto }: RowProps) {
  const t = useTranslations("admin_dashboard");
  const tp = useTranslations("admin_deliver");
  const to = useTranslations("admin_orders");
  if (o.fulfillment.method !== "delivery") return null;
  const f = o.fulfillment;
  const zone = findDeliveryZoneByZip(f.address.zip);
  const addons = addonsLine(o);
  const done = o.status === "delivered";
  const pay = paymentFace(o);
  const payText = pay.state === "paid" || pay.state === "refunded" ? to("payment_status." + pay.state)
    : pay.state === "account" ? to("on_account_short")
    : t("collect_amount", { amount: money(pay.dueCents) });
  // A finished delivery steps back in a softer ink, never with opacity: it must still read.
  const ink = done ? "text-mute-600" : "text-ink";
  return (
    <li>
      <Card
        className="p-0 sm:p-0"
        footer={
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <AdminButton variant="secondary" icon={NavigationArrow} href={mapsDirectionsUrl(f.address)} target="_blank" rel="noreferrer"
              className={f.recipient.phone ? "" : "col-span-2 sm:col-auto"}>{t("action_directions")}</AdminButton>
            {f.recipient.phone && (
              <AdminButton variant="secondary" icon={Phone} href={`tel:${f.recipient.phone}`} className="min-w-0 [overflow-wrap:anywhere]">{f.recipient.phone}</AdminButton>
            )}
            {!done && o.status !== "out-for-delivery" && (
              <AdminButton variant="secondary" icon={Truck} className="col-span-2 sm:ml-auto" onClick={() => onAdvance(o.id, "out-for-delivery")}>{t("action_en_route")}</AdminButton>
            )}
            {!done && (
              <AdminButton variant="primary" icon={CheckCircle} className={`col-span-2 ${o.status === "out-for-delivery" ? "sm:ml-auto" : ""}`} onClick={() => onAdvance(o.id, "delivered")}>{t("action_delivered")}</AdminButton>
            )}
          </div>
        }
      >
        <div onClick={() => onOpen(o.id)} className="flex cursor-pointer flex-wrap gap-x-4 gap-y-3 px-4 py-4 sm:flex-nowrap sm:px-5">
          <div className="flex w-full items-baseline gap-2.5 sm:block sm:w-[104px] sm:shrink-0">
            <p data-testid="delivery-time" className={`font-display text-[22px] leading-tight ${ink}`}>
              {formatClock(f.window.time, lang) ?? to("slot." + f.window.slot)}
            </p>
            {zone && <p className="text-[13px] text-mute-500 sm:mt-1">{zone.label[lang]}</p>}
          </div>
          <OrderThumb src={firstThumb(o)} size="md" className={done ? "opacity-60" : ""} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h3 className={`min-w-0 text-lg font-bold leading-snug ${ink}`}>
                {/* No handler of its own: the press bubbles up to the card, which opens the order. */}
                <button type="button" className="-my-2.5 block min-h-11 py-2.5 text-left [overflow-wrap:anywhere] hover:underline">{f.recipient.name}</button>
              </h3>
              <span className="text-[13px] text-mute-500">#{o.id.slice(-6)}</span>
            </div>
            {f.address.placeName && (
              <p className={`text-[15px] font-semibold [overflow-wrap:anywhere] ${ink}`}>{f.address.placeName}</p>
            )}
            <p className={`text-[15px] [overflow-wrap:anywhere] ${ink}`}>{`${streetLine(f.address)}, ${f.address.city} ${f.address.zip}`}</p>
            <p className="mt-0.5 text-sm text-mute-600 [overflow-wrap:anywhere]">
              {itemsLine(o)}
              {addons.length > 0 && <span className="text-admin-good-ink"> + {addons.join(", ")}</span>}
            </p>
            {f.cardMessage && (
              <p className="mt-2 rounded-xl bg-admin-soft px-3 py-2 text-sm italic text-mute-600 [overflow-wrap:anywhere]">&quot;{f.cardMessage}&quot;</p>
            )}
          </div>
          <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 sm:w-auto sm:shrink-0 sm:flex-col sm:items-end">
            <StatusTag tone={FULFILLMENT_TONE[o.status]}>{to("fulfillment_status." + o.status)}</StatusTag>
            <span className={`text-sm font-bold ${TONE_TEXT[pay.tone]}`}>{payText}</span>
            {done && hasPhoto && (
              <span className="inline-flex items-center gap-1 text-[13px] text-mute-600"><Camera size={15} aria-hidden /> {tp("photo_badge")}</span>
            )}
            <span className={`ml-auto font-display text-xl leading-tight ${ink}`}>{money(o.totals.totalCents)}</span>
          </div>
        </div>
      </Card>
    </li>
  );
}

export type RunSheetViewMode = "time" | "zone";

type Props = {
  orders: Order[];
  locale: string;
  /** "time" (default) buckets by slot; "zone" buckets by delivery zone. */
  view?: RunSheetViewMode;
  onOpen: (orderId: string) => void;
  onAdvance: Advance;
  /** Ids of orders with a stored delivery photo. */
  photoOrderIds?: string[];
};

type Group = { key: string; title: string; orders: Order[] };

export default function RunSheetList({ orders, locale, view = "time", photoOrderIds = [], onOpen, onAdvance }: Props) {
  const t = useTranslations("admin_dashboard");
  const to = useTranslations("admin_orders");
  const lang = locale === "en" ? "en" : "es";

  // Only deliveries are listed (the run-sheet API returns nothing else); the
  // zone grouping's pickups bucket is therefore ignored, like the time view.
  const groups: Group[] = view === "zone"
    ? groupRunSheetByZone(orders).groups.map((g) => ({
        key: g.key,
        title: g.zone ? g.zone.label[lang] : t("zone_none"),
        orders: g.orders,
      }))
    : SLOT_ORDER.map((slot) => ({
        key: slot,
        title: to("slot." + slot),
        orders: orders
          .filter((o) => o.fulfillment.method === "delivery" && o.fulfillment.window.slot === slot)
          // Relies on Array.prototype.sort being stable (ES2019+) so same-zone
          // orders keep the API's original ordering.
          .sort((a, b) => deliveryZoneRank(deliveryZip(a)) - deliveryZoneRank(deliveryZip(b))),
      })).filter((g) => g.orders.length > 0);

  return (
    <div className="space-y-7">
      {groups.map((group) => (
        <section key={group.key} className="space-y-3">
          <SectionTitle large title={group.title} note={t("deliveries_n", { count: group.orders.length })} />
          <ul className="space-y-3">
            {group.orders.map((o) => (
              <RunSheetRow key={o.id} o={o} lang={lang} onOpen={onOpen} onAdvance={onAdvance} hasPhoto={photoOrderIds.includes(o.id)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
