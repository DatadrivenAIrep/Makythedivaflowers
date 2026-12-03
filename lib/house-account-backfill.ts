// Historical backfill: load orders that were taken on paper onto a house
// account, each with its real date, so the account's statement can be issued.
//
// Unlike the intake (POST /api/admin/orders) this NEVER texts or emails the
// customer and NEVER queues a print job: the flowers were delivered long ago.
// Orders land as delivered, unpaid, charged to the account on their own date.
import "server-only";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { saveOrder } from "@/lib/order-storage";
import { recordOrderChange } from "@/lib/order-history";
import { getAccount, listContacts } from "@/lib/house-account-storage";
import { getByPhoneUS } from "@/lib/customer-storage";
import { recordCharge } from "@/lib/house-account-ledger";
import { issueStatement } from "@/lib/house-account-statements";
import { cancelForStatement } from "@/lib/house-account-sends";
import { shopDateStr } from "@/lib/tv-slots";
import type { Order, OrderFulfillment, CustomCartLine } from "@/types/order";
import type { Statement } from "@/types/house-account";

export type BackfillItem = { title: string; qty: number; unitCents: number };
export type BackfillOrder = { date: string; items: BackfillItem[]; deliveryCents?: number };
export type BackfillInput = {
  /** Idempotency key: a batch that already loaded is refused. */
  batch: string;
  orders: BackfillOrder[];
  /** Close the period through today once the orders are in. */
  issueStatement?: boolean;
  /** Cancel the statement's queued SMS/email so nothing goes out until staff send it by hand. */
  holdSends?: boolean;
  dryRun?: boolean;
  actor?: string;
};
export type BackfillResult = {
  dryRun: boolean;
  orders: { id?: string; orderNumber?: number; date: string; totalCents: number; detail: string }[];
  totalCents: number;
  statement: Statement | null;
  canceledSends: number;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class BackfillError extends Error {}

function money(c: number): string {
  return `$${(c / 100).toFixed(c % 100 === 0 ? 0 : 2)}`;
}

/** "2 × Regular arrangement @ $75 + delivery $30" — the line shown on the statement. */
export function backfillDetail(o: BackfillOrder): string {
  const parts = o.items.map((i) => `${i.qty} × ${i.title} @ ${money(i.unitCents)}`);
  if (o.deliveryCents) parts.push(`delivery ${money(o.deliveryCents)}`);
  return parts.join(" + ");
}

export function backfillTotalCents(o: BackfillOrder): number {
  return o.items.reduce((s, i) => s + i.qty * i.unitCents, 0) + (o.deliveryCents ?? 0);
}

function validate(input: BackfillInput, today: string): void {
  if (!input.batch || !/^[\w-]{3,40}$/.test(input.batch)) throw new BackfillError("invalid_batch");
  if (!input.orders.length) throw new BackfillError("no_orders");
  for (const o of input.orders) {
    if (!DATE.test(o.date) || o.date > today) throw new BackfillError(`invalid_date:${o.date}`);
    if (!o.items.length) throw new BackfillError(`no_items:${o.date}`);
    for (const i of o.items) {
      if (!i.title.trim() || !Number.isInteger(i.qty) || i.qty < 1 || !Number.isInteger(i.unitCents) || i.unitCents < 1) {
        throw new BackfillError(`invalid_item:${o.date}`);
      }
    }
    if (o.deliveryCents != null && (!Number.isInteger(o.deliveryCents) || o.deliveryCents < 0)) {
      throw new BackfillError(`invalid_delivery:${o.date}`);
    }
  }
}

function newId(): string {
  return `do_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function backfillAccountOrders(accountId: string, input: BackfillInput): Promise<BackfillResult> {
  runMigrations();
  const account = getAccount(accountId);
  if (!account) throw new BackfillError("account_not_found");
  const today = shopDateStr(new Date());
  validate(input, today);

  const marker = `[backfill ${input.batch}]`;
  const dup = getDb()
    .prepare("SELECT 1 FROM orders WHERE house_account_id = ? AND internal_notes LIKE ? LIMIT 1")
    .get(accountId, `%${marker}%`);
  if (dup) throw new BackfillError("batch_already_loaded");

  const contact = listContacts(accountId)[0] ?? (account.billingPhone ? getByPhoneUS(account.billingPhone) : null);
  const phone = contact?.phone ?? account.billingPhone;
  if (!phone) throw new BackfillError("no_contact_phone");
  const contactName = contact?.name ?? account.billingName ?? account.name;
  const address = contact?.lastAddress;

  const sorted = [...input.orders].sort((a, b) => a.date.localeCompare(b.date));
  const result: BackfillResult = { dryRun: !!input.dryRun, orders: [], totalCents: 0, statement: null, canceledSends: 0 };
  const actor = input.actor ?? "maky";

  for (const o of sorted) {
    const detail = backfillDetail(o);
    const subtotal = o.items.reduce((s, i) => s + i.qty * i.unitCents, 0);
    const delivery = o.deliveryCents ?? 0;
    const total = subtotal + delivery;
    result.totalCents += total;
    if (input.dryRun) { result.orders.push({ date: o.date, totalCents: total, detail }); continue; }

    // Late morning shop time on the order's day, so every view dates it right.
    const at = new Date(`${o.date}T16:00:00.000Z`).toISOString();
    const recipient = { name: account.name, phone };
    const window = { date: o.date, slot: "morning" as const };
    const fulfillment: OrderFulfillment = address
      ? { method: "delivery", recipient, address, window }
      : { method: "pickup", recipient, window };
    const lines: CustomCartLine[] = o.items.map((i) => ({ kind: "custom", title: i.title, priceCents: i.unitCents, qty: i.qty }));
    const order: Order = {
      id: newId(),
      source: "phone",
      locale: account.locale,
      customerId: contact?.id,
      lines,
      fulfillment,
      contact: { name: contactName, phone },
      totals: { subtotalCents: subtotal, deliveryCents: delivery, discountCents: 0, tipCents: 0, taxCents: 0, totalCents: total },
      status: "delivered",
      paymentStatus: "pending",
      paymentMethod: "house-account",
      houseAccountId: account.id,
      ...(account.taxExemption.exempt && account.taxExemption.cert ? { taxExempt: { cert: account.taxExemption.cert } } : {}),
      takenBy: actor,
      internalNotes: `${marker} Carga histórica (hoja de papel): ${detail}`,
      createdAt: at,
      updatedAt: at,
    };
    await saveOrder(order);
    await recordOrderChange({ orderId: order.id, actor, kind: "created", summary: `Carga histórica · ${o.date} · sin mensajes ni impresión` });
    recordCharge({ accountId: account.id, orderId: order.id, amountCents: total, note: detail, actor, createdAt: at });
    result.orders.push({ id: order.id, orderNumber: order.orderNumber, date: o.date, totalCents: total, detail });
  }

  if (!input.dryRun && input.issueStatement) {
    result.statement = issueStatement(account.id, today, { today });
    if (result.statement && input.holdSends) result.canceledSends = cancelForStatement(result.statement.id);
  }
  return result;
}
