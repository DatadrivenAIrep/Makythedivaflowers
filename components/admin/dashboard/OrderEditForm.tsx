"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import Card from "@/components/admin/ui/Card";
import Field from "@/components/admin/ui/Field";
import AdminButton from "./AdminButton";
import type { Order, CartLine, OrderTotals } from "@/types/order";
import FulfillmentBlock, { type FulfillmentState, toOrderFulfillment } from "@/components/admin/intake/FulfillmentBlock";
import ProductPicker from "@/components/admin/intake/ProductPicker";
import CartLines from "@/components/admin/intake/CartLines";
import CartTotals from "@/components/admin/intake/CartTotals";
import TaxExemptToggle from "@/components/admin/intake/TaxExemptToggle";
import { isRequestExempt } from "@/lib/tax-exempt";
import type { DefaultExemption, TaxExemptRequest } from "@/types/tax-exempt";
import { usePricedProducts } from "@/components/catalog/PricedCatalog";
import type { OrderEditPatch } from "@/lib/order-edit";
import { localYmd } from "@/lib/format-datetime";
import { PLACE_NAME_MAX } from "@/schemas/place-name";

const TITLE = "font-display text-lg font-medium leading-tight text-ink";

function orderToFulfillmentState(o: Order): FulfillmentState {
  const f = o.fulfillment;
  return {
    method: f.method,
    recipient: { ...f.recipient },
    address: f.method === "delivery" ? { ...f.address }
      : { street1: "", city: "", state: "NY", zip: "", country: "US" },
    window: f.method !== "in-store" ? { ...f.window }
      : { date: localYmd(), slot: "midday" },
    cardMessage: f.cardMessage ?? "",
    funeral: o.funeral ?? false,
  };
}

export default function OrderEditForm({
  order, busy, onCancel, onSave,
}: {
  order: Order;
  busy: boolean;
  onCancel: () => void;
  onSave: (patch: OrderEditPatch) => void;
}) {
  const products = usePricedProducts();
  const t = useTranslations("admin_orders");
  const ti = useTranslations("admin_intake");
  const tx = useTranslations("admin_tax_exempt");
  const [contact, setContact] = useState({
    name: order.contact.name ?? "", email: order.contact.email ?? "", phone: order.contact.phone,
  });
  const [fulfillment, setFulfillment] = useState<FulfillmentState>(orderToFulfillmentState(order));
  const [lines, setLines] = useState<CartLine[]>(order.lines);
  const [override, setOverride] = useState<Partial<OrderTotals>>({});
  // undefined = keep the order's stored exemption snapshot (the PATCH default).
  const [taxExempt, setTaxExempt] = useState<TaxExemptRequest | undefined>(undefined);
  const exemptFallback: DefaultExemption | null = order.taxExempt ? { cert: order.taxExempt.cert, source: "order" } : null;
  const exemptOn = isRequestExempt(exemptFallback, taxExempt);
  const [certError, setCertError] = useState(false);
  const [placeError, setPlaceError] = useState(false);

  function addLine(line: CartLine) {
    setLines((prev) => {
      if (line.kind === "catalog") {
        const idx = prev.findIndex((l) => l.kind === "catalog" && l.productId === line.productId && l.variantId === line.variantId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: (next[idx] as CartLine).qty + 1 } as CartLine;
          return next;
        }
      }
      return [...prev, line];
    });
  }

  function submit() {
    // The server would 400 a one-off exemption without a certificate; say so here.
    if (exemptOn && !exemptFallback && !taxExempt?.cert?.trim()) { setCertError(true); return; }
    setCertError(false);
    const f = toOrderFulfillment(fulfillment);
    const tooLong = f.method === "delivery" && (f.address.placeName?.trim().length ?? 0) > PLACE_NAME_MAX;
    setPlaceError(tooLong);
    if (tooLong) return;
    const patch: OrderEditPatch = {
      contact: { name: contact.name || undefined, email: contact.email || undefined, phone: contact.phone },
      fulfillmentMethod: f.method,
      recipient: f.recipient,
      cardMessage: f.cardMessage ?? "",
      funeral: fulfillment.funeral ?? false,
      lines,
      ...(f.method === "delivery" ? { address: f.address } : {}),
      ...(f.method !== "in-store" ? { window: f.window } : {}),
      ...(Object.keys(override).length ? { totalsOverride: override } : {}),
      ...(taxExempt ? { taxExempt } : {}),
    };
    onSave(patch);
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h3 className={TITLE}>{t("contact")}</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("phone")} type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
          <Field label={t("name")} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
        </div>
        <Field label={t("email")} inputMode="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
      </Card>

      <Card overflow="visible" className="space-y-3">
        <h3 className={TITLE}>{ti("section_fulfillment")}</h3>
        <FulfillmentBlock value={fulfillment} onChange={setFulfillment} />
        {placeError && <p role="alert" className="text-sm font-medium text-admin-urgent-ink">{ti("save_error.place_name_too_long")}</p>}
      </Card>

      <Card className="space-y-3">
        <h3 className={TITLE}>{ti("section_products")}</h3>
        <ProductPicker products={products} onAdd={addLine} />
        <CartLines lines={lines} onChangeLines={setLines} />
      </Card>

      <Card className="space-y-3">
        <h3 className={TITLE}>{ti("section_payment")}</h3>
        <TaxExemptToggle fallback={exemptFallback} value={taxExempt} onChange={(v) => { setTaxExempt(v); setCertError(false); }} />
        {certError && <p role="alert" className="text-sm font-medium text-admin-urgent-ink">{tx("cert_required")}</p>}
        <CartTotals
          lines={lines}
          fulfillmentMethod={fulfillment.method}
          deliveryZip={fulfillment.address.zip}
          deliveryCity={fulfillment.address.city}
          override={override}
          onOverride={setOverride}
          taxExempt={exemptOn}
          baseDiscountCents={order.totals.discountCents}
          baseTipCents={order.totals.tipCents}
        />
      </Card>

      <div className="flex gap-2">
        <AdminButton variant="primary" disabled={busy || lines.length === 0} onClick={submit}>
          {busy ? t("saving") : t("save_changes")}
        </AdminButton>
        <AdminButton disabled={busy} onClick={onCancel}>{t("cancel")}</AdminButton>
      </div>
    </div>
  );
}
