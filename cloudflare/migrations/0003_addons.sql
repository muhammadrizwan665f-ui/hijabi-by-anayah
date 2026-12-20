-- Premium add-ons: 48-hour free trial, then unlocked only with a developer-issued code.
CREATE TABLE IF NOT EXISTS addon_licenses (
  addon_id TEXT PRIMARY KEY,
  trial_started_at TEXT,
  trial_ends_at TEXT,
  purchased_at TEXT,
  preview_ends_at TEXT,
  config TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS addon_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
