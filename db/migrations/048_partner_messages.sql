-- Chat entre cada persona de una funeraria y la tienda. Nunca se mezcla con los SMS de clientes.
CREATE TABLE partner_messages (
  id TEXT PRIMARY KEY, client_key TEXT NOT NULL UNIQUE,
  home_id TEXT NOT NULL REFERENCES funeral_homes(id), phone TEXT NOT NULL, -- 10 cifras
  author TEXT NOT NULL,                         -- home | shop
  body TEXT NOT NULL,
  about_order_id TEXT, about_request_id TEXT, about_label TEXT, -- «#4821» o el nombre del arreglo
  sms_status TEXT, sms_error TEXT,              -- solo en las de la tienda
  created_at TEXT NOT NULL, read_at TEXT        -- leído por el otro lado
);
CREATE INDEX idx_partner_messages_thread ON partner_messages(home_id, phone, created_at);
CREATE INDEX idx_partner_messages_unread ON partner_messages(author, read_at);
