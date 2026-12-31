-- Funerarias asociadas: comisión por pedido referido.
ALTER TABLE funeral_homes ADD COLUMN status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE funeral_homes ADD COLUMN slug TEXT;
ALTER TABLE funeral_homes ADD COLUMN started_on TEXT;
ALTER TABLE funeral_homes ADD COLUMN ended_on TEXT;
ALTER TABLE funeral_homes ADD COLUMN w9_received INTEGER NOT NULL DEFAULT 0;
ALTER TABLE funeral_homes ADD COLUMN notes TEXT;
CREATE UNIQUE INDEX idx_funeral_homes_slug ON funeral_homes(slug) WHERE slug IS NOT NULL;

CREATE TABLE funeral_home_terms (
  home_id TEXT NOT NULL REFERENCES funeral_homes(id),
  effective_month TEXT NOT NULL,            -- YYYY-MM
  base_pct INTEGER NOT NULL, top_pct INTEGER NOT NULL,
  threshold_cents INTEGER, pay_days INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (home_id, effective_month)
);

-- home_id NULL = Maky respondió «no lo refirió nadie».
CREATE TABLE order_referrals (
  order_id TEXT PRIMARY KEY, home_id TEXT, via TEXT,
  actor TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX idx_order_referrals_home ON order_referrals(home_id);

CREATE TABLE commission_statements (
  id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, home_id TEXT NOT NULL REFERENCES funeral_homes(id),
  month TEXT NOT NULL, terms_json TEXT NOT NULL, lines_json TEXT NOT NULL, adjustments_json TEXT NOT NULL,
  sales_cents INTEGER NOT NULL, commission_cents INTEGER NOT NULL, adjustments_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL, due_date TEXT NOT NULL,
  status TEXT NOT NULL,                     -- open | paid | settled | void
  paid_on TEXT, paid_method TEXT, paid_reference TEXT, created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_commission_statement_month ON commission_statements(home_id, month) WHERE status != 'void';
CREATE TABLE commission_number_seq (last_value INTEGER NOT NULL);
INSERT INTO commission_number_seq (last_value) VALUES (1000);

CREATE TABLE commission_adjustments (
  id TEXT PRIMARY KEY, home_id TEXT NOT NULL REFERENCES funeral_homes(id),
  amount_cents INTEGER NOT NULL, reason TEXT NOT NULL,
  kind TEXT NOT NULL,                       -- manual | correction | carry
  source_statement_id TEXT,                 -- correction y carry: el reporte que los originó
  dismissed INTEGER NOT NULL DEFAULT 0,     -- corrección descartada: no suma, pero no se vuelve a proponer
  bases_json TEXT,                          -- correction: { pedido: base } de los pedidos que cambiaron
  statement_id TEXT,                        -- NULL = aún sin reporte
  actor TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX idx_commission_adjustments_home ON commission_adjustments(home_id, statement_id);

-- Solo la escribe changeFulfillmentStatus: así una edición posterior no la borra.
ALTER TABLE orders ADD COLUMN delivered_at TEXT;
UPDATE orders SET delivered_at = COALESCE(
  (SELECT MAX(c.at) FROM order_changes c WHERE c.order_id = orders.id AND c.kind = 'fulfillment' AND c.summary LIKE '%→ delivered'),
  updated_at)
WHERE fulfillment_status = 'delivered';
