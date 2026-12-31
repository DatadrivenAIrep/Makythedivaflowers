-- Portal de funerarias: personas con acceso, códigos, cierres de sesión y avisos.
CREATE TABLE funeral_home_people (
  id TEXT PRIMARY KEY, home_id TEXT NOT NULL REFERENCES funeral_homes(id),
  name TEXT NOT NULL, phone TEXT NOT NULL,      -- 10 cifras
  locale TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL, removed_at TEXT
);
CREATE UNIQUE INDEX idx_funeral_home_people_active ON funeral_home_people(home_id, phone) WHERE removed_at IS NULL;
CREATE INDEX idx_funeral_home_people_phone ON funeral_home_people(phone);

CREATE TABLE partner_login_codes (
  phone TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);

-- Una sesión anterior a esta marca ya no vale para ese número.
CREATE TABLE partner_session_cutoffs (phone TEXT PRIMARY KEY, valid_after_ms INTEGER NOT NULL);

CREATE TABLE commission_statement_notices (
  id TEXT PRIMARY KEY, statement_id TEXT NOT NULL REFERENCES commission_statements(id),
  person_id TEXT NOT NULL, status TEXT NOT NULL, -- sending | sent | skipped | failed
  error TEXT, created_at TEXT NOT NULL
);
CREATE INDEX idx_statement_notices ON commission_statement_notices(statement_id);
