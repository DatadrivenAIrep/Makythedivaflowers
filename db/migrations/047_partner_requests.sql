-- Pedidos que arma el director en el portal. No son órdenes hasta que la familia paga.
CREATE TABLE partner_requests (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,
  client_key TEXT NOT NULL UNIQUE,               -- la pone el navegador: el segundo toque trae la misma
  home_id TEXT NOT NULL REFERENCES funeral_homes(id), person_id TEXT NOT NULL,
  payer_name TEXT NOT NULL, payer_phone TEXT NOT NULL, locale TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  lines_json TEXT NOT NULL, titles_json TEXT NOT NULL, totals_json TEXT NOT NULL,
  fulfillment_json TEXT NOT NULL,
  window_date TEXT NOT NULL, window_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',        -- waiting | paid | canceled
  canceled_by TEXT, canceled_at TEXT,
  order_id TEXT NOT NULL UNIQUE,                 -- reservado al crear; la orden nace con él
  paid_at TEXT,
  stripe_session_id TEXT, stripe_expires_at INTEGER, stripe_attempt INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX idx_partner_requests_home ON partner_requests(home_id, created_at);
CREATE INDEX idx_partner_requests_payer ON partner_requests(payer_phone);
CREATE TABLE partner_request_sends (
  id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES partner_requests(id),
  status TEXT NOT NULL,                          -- sending | sent | skipped | failed
  error TEXT, body TEXT NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX idx_partner_request_sends ON partner_request_sends(request_id);
