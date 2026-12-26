-- Event sheets: one production sheet per wedding/event.
-- Only IF NOT EXISTS statements: parallel build workers may replay this.

CREATE TABLE IF NOT EXISTS events (
  id            TEXT PRIMARY KEY,
  inquiry_id    TEXT UNIQUE,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL,
  event_date    TEXT,
  event_time    TEXT,
  venue         TEXT NOT NULL DEFAULT '',
  venue_address TEXT NOT NULL DEFAULT '',
  guests        INTEGER,
  contact_name  TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  notes         TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date);

CREATE TABLE IF NOT EXISTS event_people (
  id       TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  role     TEXT NOT NULL,
  name     TEXT NOT NULL,
  note     TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_people_event ON event_people(event_id);

CREATE TABLE IF NOT EXISTS event_sections (
  id       TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name     TEXT NOT NULL,
  position INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_sections_event ON event_sections(event_id);

CREATE TABLE IF NOT EXISTS event_items (
  id           TEXT PRIMARY KEY,
  section_id   TEXT NOT NULL REFERENCES event_sections(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  quantity     INTEGER NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  position     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_items_section ON event_items(section_id);

CREATE TABLE IF NOT EXISTS materials (
  id               TEXT PRIMARY KEY,
  kind             TEXT NOT NULL,
  name             TEXT NOT NULL,
  color            TEXT,
  unit             TEXT NOT NULL,
  rentable_default INTEGER NOT NULL DEFAULT 0,
  norm_key         TEXT NOT NULL UNIQUE,
  created_at       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event_item_materials (
  id           TEXT PRIMARY KEY,
  item_id      TEXT NOT NULL REFERENCES event_items(id) ON DELETE CASCADE,
  material_id  TEXT NOT NULL REFERENCES materials(id),
  qty_per_item REAL NOT NULL,
  rented       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_event_item_materials_item ON event_item_materials(item_id);
CREATE INDEX IF NOT EXISTS idx_event_item_materials_material ON event_item_materials(material_id);

CREATE TABLE IF NOT EXISTS event_item_charges (
  id           TEXT PRIMARY KEY,
  item_id      TEXT NOT NULL REFERENCES event_items(id) ON DELETE CASCADE,
  label        TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  per          TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_item_charges_item ON event_item_charges(item_id);

CREATE TABLE IF NOT EXISTS event_base_returns (
  event_id     TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  material_id  TEXT NOT NULL REFERENCES materials(id),
  returned_qty INTEGER NOT NULL,
  PRIMARY KEY (event_id, material_id)
);

-- item_id has no foreign key on purpose: the files live on disk, so the caller
-- removes an item's files itself before the item goes away.
CREATE TABLE IF NOT EXISTS event_files (
  id            TEXT PRIMARY KEY,
  event_id      TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  item_id       TEXT,
  kind          TEXT NOT NULL,
  token         TEXT NOT NULL UNIQUE,
  mime          TEXT NOT NULL,
  bytes         INTEGER NOT NULL,
  original_name TEXT NOT NULL,
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_event_files_event ON event_files(event_id);

CREATE TABLE IF NOT EXISTS event_uploads (
  id             TEXT PRIMARY KEY,
  event_id       TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  item_id        TEXT,
  kind           TEXT NOT NULL,
  mime           TEXT NOT NULL,
  original_name  TEXT NOT NULL,
  total_bytes    INTEGER NOT NULL,
  received_bytes INTEGER NOT NULL,
  next_index     INTEGER NOT NULL,
  created_at     TEXT NOT NULL
);
