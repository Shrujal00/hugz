CREATE TABLE waitlist (
  email TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'website',
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
