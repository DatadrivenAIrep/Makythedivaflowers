import "server-only";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { rowToOrder, orderToRow, statusOncePaid, type OrderRow } from "@/lib/order-row";
import type { Order, PaymentMethod, FulfillmentStatus } from "@/types/order";
import { recordOrderChange } from "@/lib/order-history";
import { redeemPromo } from "@/lib/promo";
import { withTransaction } from "@/lib/db-tx";
import { recordPaymentRow, toLogMethod, type PaymentRowMethod } from "@/lib/payments-storage";

function money(c: number): string { return `$${(c / 100).toFixed(2)}`; }

const MANUAL_PAYMENT_METHODS: PaymentMethod[] = ["cash", "zelle", "card-terminal", "ach"];

export async function markPaidManual(
  orderId: string,
  args: { method: PaymentMethod; note?: string },
): Promise<Order> {
  runMigrations();
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!row) throw new Error(`order not found: ${orderId}`);
  const cur = rowToOrder(row);
  // An account order is paid only through the account ledger.
  if (cur.houseAccountId) throw new Error("on_account");
  // Idempotent: if already paid, return as-is regardless of method arg.
  if (cur.paymentStatus === "paid") return cur;

  if (!MANUAL_PAYMENT_METHODS.includes(args.method)) {
    throw new Error(`unsupported manual method: ${args.method}`);
  }

  const now = new Date().toISOString();
  const noteLine = `[${now}] [paid manually as ${args.method}]${args.note ? " " + args.note : ""}`;
  const internalNotes = cur.internalNotes ? `${cur.internalNotes}\n${noteLine}` : noteLine;

  const next: Order = {
    ...cur,
    status: statusOncePaid(cur.status),
    paymentStatus: "paid",
    paymentMethod: args.method,
    paidAt: now,
    amountPaidCents: cur.totals.totalCents,
    internalNotes,
    updatedAt: now,
  };
  const due = cur.totals.totalCents - (cur.amountPaidCents ?? 0);
  withTransaction(() => {
    upsert(next);
    if (due > 0) {
      recordPaymentRow({
        kind: (cur.amountPaidCents ?? 0) > 0 ? "balance" : "payment",
        method: toLogMethod(args.method),
        amountCents: due,
        orderId,
        source: "mark_paid",
        actor: "maky",
      });
    }
  });
  await recordOrderChange({
    orderId, actor: "maky", kind: "payment",
    summary: (cur.amountPaidCents ?? 0) > 0
      ? `Saldo pagado en ${args.method} · ${money(cur.totals.totalCents - (cur.amountPaidCents ?? 0))}`
      : `Pagado en ${args.method} · ${money(cur.totals.totalCents)}`,
  });

  // A promo on a pending order is only burned once payment actually lands.
  // Idempotent per order, so a re-mark or a Stripe race never double-counts.
  if (cur.promoId && cur.totals.discountCents > 0) {
    try {
      redeemPromo(cur.promoId, orderId, cur.totals.discountCents);
    } catch (e) {
      console.error(JSON.stringify({ event: "promo_redeem_failed", orderId, error: String(e) }));
    }
  }

  // Mirror the Stripe webhook side-effects so customers get the same paid-order
  // confirmation regardless of whether payment landed via Stripe or manual.
  // Failures are swallowed: the DB mutation already succeeded, and dispatch can
  // be retried via the resend endpoint.
  try {
    const { dispatchPaymentConfirmed } = await import("@/lib/order-dispatch");
    await dispatchPaymentConfirmed(next);
  } catch (e) {
    console.error(JSON.stringify({ event: "dispatch_payment_confirmed_failed", orderId, error: String(e) }));
  }
  if (next.contact.email) {
    try {
      const { notifyOrderPaid } = await import("@/lib/order-notifications");
      await notifyOrderPaid(next);
    } catch (e) {
      console.error(JSON.stringify({ event: "notify_order_paid_failed", orderId, error: String(e) }));
    }
  }

  return next;
}

const DEPOSIT_METHODS = ["cash", "zelle", "card-terminal", "ach"] as const;
export type DepositMethod = (typeof DEPOSIT_METHODS)[number];

// Records a partial payment (deposit / down payment) on a pending order. It adds
// to amount_paid so the balance due shrinks; the order stays pending until the
// rest is collected. A deposit that covers the whole remaining balance is just a
// full payment, so it goes through markPaidManual (confirmations, promo burn).
export async function recordDeposit(
  orderId: string,
  args: { amountCents: number; method: DepositMethod; note?: string },
  actor: string,
): Promise<Order> {
  runMigrations();
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!row) throw new Error(`order not found: ${orderId}`);
  const cur = rowToOrder(row);
  if (cur.houseAccountId) throw new Error("on_account");
  if (cur.paymentStatus !== "pending" || cur.status === "canceled") throw new Error("not_pending");
  if (!DEPOSIT_METHODS.includes(args.method)) throw new Error(`unsupported deposit method: ${args.method}`);
  if (!Number.isInteger(args.amountCents) || args.amountCents <= 0) throw new Error("invalid_amount");

  const alreadyPaid = cur.amountPaidCents ?? 0;
  const remaining = cur.totals.totalCents - alreadyPaid;
  if (args.amountCents > remaining) throw new Error("deposit exceeds balance");
  if (args.amountCents === remaining) {
    return markPaidManual(orderId, { method: args.method, note: args.note });
  }

  const now = new Date().toISOString();
  const noteLine = `[${now}] [deposit ${money(args.amountCents)} via ${args.method}]${args.note ? " " + args.note : ""}`;
  const internalNotes = cur.internalNotes ? `${cur.internalNotes}\n${noteLine}` : noteLine;
  const paid = alreadyPaid + args.amountCents;
  const next: Order = {
    ...cur,
    paymentMethod: args.method,
    amountPaidCents: paid,
    internalNotes,
    updatedAt: now,
  };
  withTransaction(() => {
    upsert(next);
    recordPaymentRow({
      kind: "deposit",
      method: args.method,
      amountCents: args.amountCents,
      orderId,
      source: "deposit",
      actor,
    });
  });
  await recordOrderChange({
    orderId, actor, kind: "payment",
    summary: `Depósito ${money(args.amountCents)} · ${args.method} · saldo ${money(cur.totals.totalCents - paid)}`,
  });
  return next;
}

function upsert(order: Order): void {
  const db = getDb();
  const row = orderToRow(order);
  db.prepare(
    `UPDATE orders SET payment_status=@payment_status, payment_method=@payment_method,
       paid_at=@paid_at, amount_paid_cents=@amount_paid_cents, fulfillment_status=@fulfillment_status,
       internal_notes=@internal_notes, updated_at=@updated_at WHERE id=@id`,
  ).run({
    id: row.id,
    payment_status: row.payment_status,
    payment_method: row.payment_method,
    paid_at: row.paid_at,
    amount_paid_cents: row.amount_paid_cents,
    fulfillment_status: row.fulfillment_status,
    internal_notes: row.internal_notes,
    updated_at: row.updated_at,
  });
}

const STATUS_ORDER: FulfillmentStatus[] = ["pending", "preparing", "out-for-delivery", "delivered"];

export async function changeFulfillmentStatus(
  orderId: string,
  status: FulfillmentStatus,
): Promise<Order> {
  runMigrations();
  if (!STATUS_ORDER.includes(status)) {
    throw new Error(`unsupported status: ${status}`);
  }
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!row) throw new Error(`order not found: ${orderId}`);
  const cur = rowToOrder(row);
  if (cur.status === status) return cur;
  const fromIdx = STATUS_ORDER.indexOf(cur.status as FulfillmentStatus);
  const toIdx = STATUS_ORDER.indexOf(status);
  if (fromIdx === -1) throw new Error(`cannot advance from ${cur.status}`);
  if (toIdx <= fromIdx) throw new Error(`invalid transition ${cur.status} → ${status}`);
  const now = new Date().toISOString();
  const next: Order = { ...cur, status, updatedAt: now };
  withTransaction(() => {
    upsert(next);
    // Not part of Order, so later edits never overwrite it; commissions read it.
    if (status === "delivered") db.prepare("UPDATE orders SET delivered_at = ? WHERE id = ?").run(now, orderId);
  });
  await recordOrderChange({
    orderId, actor: "maky", kind: "fulfillment",
    summary: `Estado: ${cur.status} → ${status}`,
  });
  if (status === "out-for-delivery") {
    try {
      const { dispatchOutForDelivery } = await import("@/lib/order-dispatch");
      await dispatchOutForDelivery(next);
    } catch (e) {
      console.error(JSON.stringify({ event: "dispatch_out_for_delivery_failed", orderId, error: String(e) }));
    }
  } else if (status === "delivered") {
    try {
      const { dispatchDelivered } = await import("@/lib/order-dispatch");
      await dispatchDelivered(next);
    } catch (e) {
      console.error(JSON.stringify({ event: "dispatch_delivered_failed", orderId, error: String(e) }));
    }
  }
  return next;
}

/**
 * What a refunded cancel hands back, per method: the order's logged money netted
 * per method (refund rows are already negative), one negative row for each
 * method still holding money. Gift-card money comes back as a "gift-card" row
 * (the cancel route credits the card). Orders paid before the payments log
 * existed have no rows: fall back to one row in the order's own method.
 * Read-only; call it inside the writer's transaction.
 */
function refundRowsFor(cur: Order): { method: PaymentRowMethod; amountCents: number }[] {
  const logged = getDb()
    .prepare("SELECT method, amount_cents FROM payments WHERE order_id = ?")
    .all(cur.id) as { method: PaymentRowMethod; amount_cents: number }[];
  if (logged.length > 0) {
    const net = new Map<PaymentRowMethod, number>();
    for (const r of logged) net.set(r.method, (net.get(r.method) ?? 0) + r.amount_cents);
    return [...net]
      .filter(([, cents]) => cents > 0)
      .map(([method, cents]) => ({ method, amountCents: -cents }));
  }
  const method = toLogMethod(cur.paymentMethod);
  const paid = cur.amountPaidCents ?? 0;
  if (paid > 0) return [{ method, amountCents: -paid }];
  if (cur.paymentStatus === "paid") {
    const cents = cur.totals.totalCents - (cur.giftCardCents ?? 0);
    if (cents > 0) return [{ method, amountCents: -cents }];
  }
  return [];
}

// Records cancellation (and optional refund) state. Does NOT process a real
// Stripe/Zelle refund — that is handled manually by staff; this only reflects
// the resulting status so the ledger and customer notifications stay accurate.
export async function cancelOrder(
  orderId: string,
  args: { refund: boolean; reason?: string },
): Promise<Order> {
  runMigrations();
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!row) throw new Error(`order not found: ${orderId}`);
  const cur = rowToOrder(row);
  if (cur.status === "delivered") throw new Error("cannot cancel a delivered order");
  if (cur.status === "canceled") return cur;
  // An account order's money lives on the account: a refund is recorded there
  // (positive adjustment "Reembolso"), never as an order-level refund.
  if (cur.houseAccountId && args.refund) throw new Error("on_account");
  if (args.refund && cur.paymentStatus !== "paid") {
    throw new Error("cannot refund an unpaid order");
  }

  const now = new Date().toISOString();
  const noteLine = `[${now}] [canceled${args.refund ? " + refunded" : ""}]${args.reason ? " " + args.reason : ""}`;
  const internalNotes = cur.internalNotes ? `${cur.internalNotes}\n${noteLine}` : noteLine;

  const next: Order = {
    ...cur,
    status: "canceled",
    paymentStatus: args.refund ? "refunded" : cur.paymentStatus,
    internalNotes,
    updatedAt: now,
  };
  withTransaction(() => {
    upsert(next);
    if (args.refund) {
      for (const r of refundRowsFor(cur)) {
        recordPaymentRow({ ...r, kind: "refund", orderId, source: "cancel_refund", actor: "maky" });
      }
    }
  });
  await recordOrderChange({
    orderId, actor: "maky", kind: "cancel",
    summary: `Cancelada${args.refund ? " + reembolso" : ""}${args.reason ? ` · ${args.reason}` : ""}`,
  });
  // An order charged to a house account: reverse its charge on the ledger
  // (once; any money already applied to it stays on the account as credit).
  if (cur.houseAccountId) {
    try {
      const { reverseOrderCharge } = await import("@/lib/house-account-ledger");
      reverseOrderCharge(orderId, "maky");
    } catch (e) {
      console.error(JSON.stringify({ event: "house_account_reverse_failed", orderId, error: String(e) }));
    }
  }
  return next;
}

export async function appendInternalNote(
  orderId: string,
  text: string,
  author: string,
): Promise<Order> {
  runMigrations();
  const trimmed = text.trim();
  if (!trimmed) throw new Error("note text required");
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!row) throw new Error(`order not found: ${orderId}`);
  const cur = rowToOrder(row);
  const now = new Date().toISOString();
  const noteLine = `[${now} · ${author}] ${trimmed}`;
  const internalNotes = cur.internalNotes ? `${cur.internalNotes}\n${noteLine}` : noteLine;
  const next: Order = { ...cur, internalNotes, updatedAt: now };
  upsert(next);
  await recordOrderChange({ orderId, actor: author, kind: "note", summary: "Nota agregada" });
  return next;
}

// Records that the in-person difference was settled: sets amount_paid to the
// current total so the balance reads zero. Does NOT move money in Stripe.
export async function settleBalance(
  orderId: string,
  actor: string,
  method?: "cash" | "zelle" | "card-terminal" | "ach" | "check",
): Promise<Order> {
  runMigrations();
  const db = getDb();
  const row = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined;
  if (!row) throw new Error(`order not found: ${orderId}`);
  const cur = rowToOrder(row);
  if (cur.houseAccountId) throw new Error("on_account");
  const now = new Date().toISOString();
  const next: Order = { ...cur, amountPaidCents: cur.totals.totalCents, updatedAt: now };
  const due = cur.totals.totalCents - (cur.amountPaidCents ?? 0);
  withTransaction(() => {
    upsert(next);
    if (due > 0) {
      recordPaymentRow({
        kind: "balance",
        method: method ?? "unknown",
        amountCents: due,
        orderId,
        source: "settle",
        actor,
      });
    } else if (due < 0) {
      // The customer was owed money (paid more than the new total) and staff
      // handed the difference back: that money left the shop.
      recordPaymentRow({
        kind: "refund",
        method: method ?? "unknown",
        amountCents: due,
        orderId,
        source: "settle",
        actor,
      });
    }
  });
  await recordOrderChange({
    orderId, actor, kind: "payment",
    summary: `${due < 0 ? "Crédito devuelto" : "Saldo saldado"}${method ? ` · ${method}` : ""} · ${money(Math.abs(due))}`,
  });
  return next;
}
