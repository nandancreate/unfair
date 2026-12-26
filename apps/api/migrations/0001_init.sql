CREATE TABLE IF NOT EXISTS drives (
  id TEXT PRIMARY KEY,
  external_id TEXT UNIQUE,
  source TEXT NOT NULL DEFAULT 'community' CHECK (source IN ('seed', 'community', 'auto-sync')),
  company TEXT NOT NULL,
  company_normalized TEXT NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  deadline TEXT DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('Mass Hiring', 'Off-Campus', 'Product', 'Big 4')),
  status TEXT NOT NULL CHECK (status IN ('Confirmed', 'Rolling', 'Expected', 'Watchlist')),
  ctc TEXT DEFAULT '',
  eligibility TEXT DEFAULT '2027 Batch',
  link TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  verifications INTEGER NOT NULL DEFAULT 0,
  flags INTEGER NOT NULL DEFAULT 0,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_drives_date ON drives(date ASC) WHERE is_hidden = 0;
CREATE INDEX IF NOT EXISTS idx_drives_category_status ON drives(category, status) WHERE is_hidden = 0;
CREATE INDEX IF NOT EXISTS idx_drives_company_norm ON drives(company_normalized);
