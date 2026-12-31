import "server-only";
import { ADJUSTMENT_MAX_CENTS, REASON_MAX, REASON_MIN, commissionOn } from "@/lib/commission";
import { openMonths, referredOrders, type Adjustment, type MonthLine } from "@/lib/commission-ledger";
import { getDb } from "@/lib/db";
import { runMigrations } from "@/lib/db-migrate";
import { withTransaction } from "@/lib/db-tx";
import { isRealDay } from "@/lib/format-datetime";
import { monthOf, nextMonth, readPartner } from "@/lib/funeral-partners";
import { addDaysStr, shopDateStr } from "@/lib/tv-slots";
import type { Terms } from "@/types/funeral-partner";

// Closing a month freezes it. A closed statement is never rewritten: whatever
// changes later becomes an adjustment in an open month.

const REFERENCE_MAX = 120;

export type StatementStatus = "open" | "paid" | "settled" | "void";
export type PayoutMethod = "check" | "zelle" | "ach" | "cash";

export type CommissionStatement = {
  id: string;
  number: string;
  homeId: string;
  month: string;
  terms: Terms;
  lines: MonthLine[];
  adjustments: Adjustment[];
  salesCents: number;
  commissionCents: number;
  adjustmentsCents: number;
  totalCents: number;
  dueDate: string;
  /** `settled`: closed with nothing to pay. */
  status: StatementStatus;
  paidOn: string | null;
  paidMethod: PayoutMethod | null;
  paidReference: string | null;
  createdAt: string;
};

export type Correction = {
  statementId: string;
  number: string;
  month: string;
  diffCents: number;
  /** What changed: `wasCents` is the base last settled, by the statement or by an accepted correction. */
  orders: { orderId: string; orderNumber: number | null; wasCents: number; nowCents: number }[];
};

type CommissionErrorCode =
  | "not_found"
  | "month_not_over" | "already_closed" | "earlier_month_open" | "nothing_to_close"
  | "not_open" | "not_paid" | "paid_invalid" | "paid_future" | "paid_early" | "already_paid" | "not_latest"
  | "adjustment_invalid" | "adjustment_locked" | "adjustment_id_used" | "correction_changed" | "month_changed";

export class CommissionError extends Error {
  code: CommissionErrorCode;
  constructor(code: CommissionErrorCode) {
    super(code);
    this.name = "CommissionError";
    this.code = code;
  }
}

type Row = {
  id: string; number: string; home_id: string; month: string;
  terms_json: string; lines_json: string; adjustments_json: string;
  sales_cents: number; commission_cents: number; adjustments_cents: number; total_cents: number;
  due_date: string; status: StatementStatus;
  paid_on: string | null; paid_method: PayoutMethod | null; paid_reference: string | null; created_at: string;
};

/** Commission base of each order, by order id. */
type Bases = Record<string, number>;

function toStatement(r: Row): CommissionStatement {
  return {
    id: r.id,
    number: r.number,
    homeId: r.home_id,
    month: r.month,
    terms: JSON.parse(r.terms_json) as Terms,
    lines: JSON.parse(r.lines_json) as MonthLine[],
    adjustments: JSON.parse(r.adjustments_json) as Adjustment[],
    salesCents: r.sales_cents,
    commissionCents: r.commission_cents,
    adjustmentsCents: r.adjustments_cents,
    totalCents: r.total_cents,
    dueDate: r.due_date,
    status: r.status,
    paidOn: r.paid_on,
    paidMethod: r.paid_method,
    paidReference: r.paid_reference,
    createdAt: r.created_at,
  };
}

/** Newest month first, void ones included. */
export function listStatements(homeId: string): CommissionStatement[] {
  runMigrations();
  const rows = getDb()
    .prepare("SELECT * FROM commission_statements WHERE home_id = ? ORDER BY month DESC, rowid DESC")
    .all(homeId) as Row[];
  return rows.map(toStatement);
}

export function getStatement(id: string): CommissionStatement | null {
  runMigrations();
  const row = getDb().prepare("SELECT * FROM commission_statements WHERE id = ?").get(id) as Row | undefined;
  return row ? toStatement(row) : null;
}

function requireStatement(id: string): CommissionStatement {
  const statement = getStatement(id);
  if (!statement) throw new CommissionError("not_found");
  return statement;
}

/** A home that never had an agreement has no months either. */
function requireAgreement(homeId: string): void {
  if (!readPartner(homeId)?.startedOn) throw new CommissionError("not_found");
}

function nextStatementNumber(): string {
  const db = getDb();
  db.prepare("UPDATE commission_number_seq SET last_value = last_value + 1").run();
  const row = db.prepare("SELECT last_value AS n FROM commission_number_seq").get() as { n: number } | undefined;
  if (!row) throw new Error("commission_number_seq row missing");
  return `FC-${row.n}`;
}

function insertAdjustment(
  homeId: string,
  a: Pick<Adjustment, "amountCents" | "reason" | "kind">,
  actor: string,
  source: { id?: string; statementId?: string; dismissed?: boolean; bases?: Bases } = {},
): Adjustment {
  const id = source.id ?? crypto.randomUUID();
  const createdAt = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO commission_adjustments
         (id, home_id, amount_cents, reason, kind, source_statement_id, dismissed, bases_json, actor, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id, homeId, a.amountCents, a.reason, a.kind, source.statementId ?? null, source.dismissed ? 1 : 0,
      source.bases ? JSON.stringify(source.bases) : null, actor, createdAt,
    );
  return { id, amountCents: a.amountCents, reason: a.reason, kind: a.kind, createdAt };
}

function insertStatement(s: CommissionStatement): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO commission_statements
           (id, number, home_id, month, terms_json, lines_json, adjustments_json, sales_cents, commission_cents,
            adjustments_cents, total_cents, due_date, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        s.id, s.number, s.homeId, s.month, JSON.stringify(s.terms), JSON.stringify(s.lines), JSON.stringify(s.adjustments),
        s.salesCents, s.commissionCents, s.adjustmentsCents, s.totalCents, s.dueDate, s.status, s.createdAt,
      );
  } catch (e) {
    if (String(e).includes("UNIQUE constraint failed: commission_statements.home_id")) {
      throw new CommissionError("already_closed");
    }
    throw e;
  }
}

/** Freezes a month that is over. Months close in order; an empty one is skipped, not closed. */
export function closeMonth(
  homeId: string, month: string, today: string, actor: string,
  /** The total Maky confirmed: the month freezes at that or not at all. */
  expectedTotalCents: number,
): CommissionStatement {
  runMigrations();
  return withTransaction(() => {
    requireAgreement(homeId);
    if (month >= monthOf(today)) throw new CommissionError("month_not_over");
    const db = getDb();
    if (db.prepare("SELECT 1 FROM commission_statements WHERE home_id = ? AND month = ? AND status != 'void'").get(homeId, month)) {
      throw new CommissionError("already_closed");
    }
    const withContent = openMonths(homeId, today).filter((m) => m.lines.length > 0 || m.adjustments.length > 0);
    if (withContent.some((m) => m.month < month)) throw new CommissionError("earlier_month_open");
    const view = withContent.find((m) => m.month === month);
    if (!view) throw new CommissionError("nothing_to_close");
    if (view.totalCents !== expectedTotalCents) throw new CommissionError("month_changed");

    const id = crypto.randomUUID();
    const number = nextStatementNumber();
    insertStatement({
      ...view,
      id,
      number,
      homeId,
      dueDate: addDaysStr(`${nextMonth(month)}-01`, view.terms.payDays - 1),
      status: view.totalCents > 0 ? "open" : "settled",
      paidOn: null,
      paidMethod: null,
      paidReference: null,
      createdAt: new Date().toISOString(),
    });
    const take = db.prepare("UPDATE commission_adjustments SET statement_id = ? WHERE id = ?");
    for (const a of view.adjustments) take.run(id, a.id);
    if (view.totalCents < 0) {
      insertAdjustment(
        homeId, { amountCents: view.totalCents, reason: `Saldo de ${number}`, kind: "carry" }, actor, { statementId: id },
      );
    }
    return requireStatement(id);
  });
}

function setPayment(
  id: string,
  status: "open" | "paid",
  p: { paidOn: string; method: PayoutMethod; reference: string | null } | null,
): CommissionStatement {
  getDb()
    .prepare("UPDATE commission_statements SET status = ?, paid_on = ?, paid_method = ?, paid_reference = ? WHERE id = ?")
    .run(status, p?.paidOn ?? null, p?.method ?? null, p?.reference ?? null, id);
  return requireStatement(id);
}

export function markStatementPaid(
  id: string,
  p: { paidOn: string; method: PayoutMethod; reference?: string },
): CommissionStatement {
  runMigrations();
  return withTransaction(() => {
    const statement = requireStatement(id);
    if (statement.status !== "open") throw new CommissionError("not_open");
    const reference = p.reference?.trim() || null;
    if (!isRealDay(p.paidOn) || (reference && reference.length > REFERENCE_MAX)) throw new CommissionError("paid_invalid");
    if (p.paidOn > shopDateStr(new Date())) throw new CommissionError("paid_future");
    if (p.paidOn < `${statement.month}-01`) throw new CommissionError("paid_early");
    return setPayment(id, "paid", { paidOn: p.paidOn, method: p.method, reference });
  });
}

export function unmarkStatementPaid(id: string): CommissionStatement {
  runMigrations();
  return withTransaction(() => {
    if (requireStatement(id).status !== "paid") throw new CommissionError("not_paid");
    return setPayment(id, "open", null);
  });
}

/** Opens the month again. Only the latest one: a later statement may already hold what this one passed on. */
export function voidStatement(id: string): CommissionStatement {
  runMigrations();
  return withTransaction(() => {
    const statement = requireStatement(id);
    const latest = listStatements(statement.homeId).find((s) => s.status !== "void");
    if (latest?.id !== id) throw new CommissionError("not_latest");
    if (statement.status === "paid") throw new CommissionError("already_paid");
    const db = getDb();
    // Cannot happen while only the latest is voided; deleting it would change a closed total.
    if (db.prepare("SELECT 1 FROM commission_adjustments WHERE source_statement_id = ? AND statement_id IS NOT NULL").get(id)) {
      throw new CommissionError("adjustment_locked");
    }
    db.prepare("DELETE FROM commission_adjustments WHERE source_statement_id = ?").run(id);
    db.prepare("UPDATE commission_adjustments SET statement_id = NULL WHERE statement_id = ?").run(id);
    db.prepare("UPDATE commission_statements SET status = 'void' WHERE id = ?").run(id);
    return requireStatement(id);
  });
}

/** `id` names one intended adjustment: sending it again writes nothing new. */
export function addAdjustment(
  homeId: string, p: { id?: string; amountCents: number; reason: string }, actor: string,
): Adjustment {
  runMigrations();
  return withTransaction(() => {
    requireAgreement(homeId);
    const reason = p.reason.trim();
    const validAmount =
      Number.isInteger(p.amountCents) && p.amountCents !== 0 && Math.abs(p.amountCents) <= ADJUSTMENT_MAX_CENTS;
    if (!validAmount || reason.length < REASON_MIN || reason.length > REASON_MAX) {
      throw new CommissionError("adjustment_invalid");
    }
    // The write lock of the transaction is held, so two requests cannot both miss the row.
    const found = p.id && (getDb()
      .prepare("SELECT home_id, amount_cents, reason, kind, created_at FROM commission_adjustments WHERE id = ?")
      .get(p.id) as { home_id: string; amount_cents: number; reason: string; kind: Adjustment["kind"]; created_at: string } | undefined);
    if (found) {
      if (found.home_id !== homeId || found.kind !== "manual" || found.amount_cents !== p.amountCents || found.reason !== reason) {
        throw new CommissionError("adjustment_id_used");
      }
      return { id: p.id!, amountCents: p.amountCents, reason, kind: "manual" as const, createdAt: found.created_at };
    }
    return insertAdjustment(homeId, { amountCents: p.amountCents, reason, kind: "manual" }, actor, { id: p.id });
  });
}

/** With `homeId`, another home's adjustment is as good as missing. */
export function removeAdjustment(id: string, homeId?: string): void {
  runMigrations();
  withTransaction(() => {
    const db = getDb();
    const row = db.prepare("SELECT home_id, kind, statement_id FROM commission_adjustments WHERE id = ?").get(id) as
      | { home_id: string; kind: Adjustment["kind"]; statement_id: string | null }
      | undefined;
    if (!row || (homeId !== undefined && row.home_id !== homeId)) throw new CommissionError("not_found");
    if (row.kind !== "manual" || row.statement_id !== null) throw new CommissionError("adjustment_locked");
    db.prepare("DELETE FROM commission_adjustments WHERE id = ?").run(id);
  });
}

/**
 * Replays the corrections already resolved for a statement. `settled` is the
 * base each order was last paid on, so its commission is always the frozen one
 * plus the accepted corrections. `ignored` is a change Maky dismissed: it stays
 * out while the order keeps that base, and it never becomes a debt.
 */
function resolvedBases(s: CommissionStatement): { settled: Map<string, number>; ignored: Map<string, number> } {
  const settled = new Map(s.lines.map((l) => [l.orderId, l.baseCents]));
  const ignored = new Map<string, number>();
  const rows = getDb()
    .prepare(
      `SELECT dismissed, bases_json FROM commission_adjustments
        WHERE source_statement_id = ? AND kind = 'correction' ORDER BY rowid`,
    )
    .all(s.id) as { dismissed: number; bases_json: string }[];
  for (const row of rows) {
    for (const [orderId, cents] of Object.entries(JSON.parse(row.bases_json) as Bases)) {
      if (row.dismissed) {
        ignored.set(orderId, cents);
      } else {
        settled.set(orderId, cents);
        ignored.delete(orderId);
      }
    }
  }
  return { settled, ignored };
}

/** Closed months that would come out different today, oldest first. Nothing changes until Maky accepts. */
export function proposedCorrections(homeId: string): Correction[] {
  runMigrations();
  const live = listStatements(homeId).filter((s) => s.status !== "void").reverse();
  if (live.length === 0) return [];
  const current = new Map(referredOrders(homeId, shopDateStr(new Date())).map((o) => [o.orderId, o]));
  return live.flatMap((s) => {
    const { settled, ignored } = resolvedBases(s);
    const orders = s.lines.map(({ orderId, orderNumber }) => {
      const wasCents = settled.get(orderId) as number;
      const order = current.get(orderId);
      const currentCents = order && order.state !== "void" ? order.baseCents : 0;
      // Delivery cannot be undone, so a counted order goes back to pending only for money.
      const owes = order?.state === "pending" && order.hasBalance;
      const nowCents = owes || ignored.get(orderId) === currentCents ? wasCents : currentCents;
      return { orderId, orderNumber, wasCents, nowCents };
    });
    const commissionOf = (base: "wasCents" | "nowCents") =>
      commissionOn(orders.reduce((sum, o) => sum + o[base], 0), s.terms);
    const diffCents = commissionOf("nowCents") - commissionOf("wasCents");
    if (diffCents === 0) return [];
    const changed = orders.filter((o) => o.nowCents !== o.wasCents);
    return [{ statementId: s.id, number: s.number, month: s.month, diffCents, orders: changed }];
  });
}

const changeKey = (orders: { orderId: string; nowCents: number }[]) =>
  orders.map((o) => `${o.orderId}:${o.nowCents}`).sort().join("|");

/** `orders` and the amount are what the page showed: deciding on anything else would cover a change nobody saw. */
export function resolveCorrection(
  p: {
    statementId: string;
    action: "accept" | "dismiss";
    expectedDiffCents: number;
    orders: { orderId: string; nowCents: number }[];
  },
  actor: string,
): void {
  runMigrations();
  withTransaction(() => {
    const { homeId, number } = requireStatement(p.statementId);
    const proposed = proposedCorrections(homeId).find((c) => c.statementId === p.statementId);
    if (!proposed || proposed.diffCents !== p.expectedDiffCents || changeKey(proposed.orders) !== changeKey(p.orders)) {
      throw new CommissionError("correction_changed");
    }
    insertAdjustment(
      homeId, { amountCents: proposed.diffCents, reason: `Corrección de ${number}`, kind: "correction" }, actor,
      {
        statementId: p.statementId,
        dismissed: p.action === "dismiss",
        bases: Object.fromEntries(proposed.orders.map((o) => [o.orderId, o.nowCents])),
      },
    );
  });
}

/** By the day it was paid, not the month it covers: what an accountant asks for. */
export function paidInYear(homeId: string, year: string): number {
  runMigrations();
  const { cents } = getDb()
    .prepare(
      `SELECT COALESCE(SUM(total_cents), 0) AS cents FROM commission_statements
        WHERE home_id = ? AND status = 'paid' AND substr(paid_on, 1, 4) = ?`,
    )
    .get(homeId, year) as { cents: number };
  return cents;
}
