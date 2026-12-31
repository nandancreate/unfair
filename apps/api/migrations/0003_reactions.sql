CREATE TABLE IF NOT EXISTS drive_reactions (
  drive_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('verify', 'flag')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (drive_id, ip_hash, kind)
);
