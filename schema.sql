-- FinPlay (Financial Crossword + Word Search) database (Cloudflare D1). Run this once.

CREATE TABLE IF NOT EXISTS distributors (
  arn          TEXT PRIMARY KEY,      -- ARN digits, e.g. 123456
  name         TEXT,
  email        TEXT,
  mobile       TEXT,
  mobile_alt   TEXT,
  city         TEXT,
  pin          TEXT,
  address      TEXT,
  valid_from   TEXT,
  valid_till   TEXT,
  kyd          TEXT,
  source       TEXT,                  -- 'amfi' = fetched from AMFI, 'manual' = typed by the player
  fetched_at   TEXT,
  first_login  TEXT,
  last_login   TEXT,
  logins       INTEGER NOT NULL DEFAULT 0,   -- crosswords started
  plays        INTEGER NOT NULL DEFAULT 0,   -- crosswords submitted
  best_correct INTEGER NOT NULL DEFAULT 0,   -- best number of correct words
  best_time    INTEGER,                      -- seconds taken for that best score
  best_at      TEXT,
  ws_plays     INTEGER NOT NULL DEFAULT 0,   -- word searches submitted
  ws_best      INTEGER NOT NULL DEFAULT 0,   -- best number of words found (of 15)
  ws_time      INTEGER,                      -- seconds taken for that best score
  ws_at        TEXT,
  rewarded     INTEGER NOT NULL DEFAULT 0,
  reward_note  TEXT
);

CREATE TABLE IF NOT EXISTS attempts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  arn           TEXT NOT NULL,
  game          TEXT NOT NULL DEFAULT 'crossword',   -- 'crossword' or 'wordsearch'
  layout        TEXT NOT NULL,         -- the puzzle given to the player
  started_at    TEXT NOT NULL,
  submitted_at  TEXT,
  time_sec      INTEGER,
  correct_words INTEGER,
  total_words   INTEGER,
  correct_cells INTEGER,
  filled_cells  INTEGER,
  total_cells   INTEGER,
  answers       TEXT,                  -- what the player typed
  status        TEXT NOT NULL DEFAULT 'open'   -- 'open' or 'submitted'
);

CREATE INDEX IF NOT EXISTS idx_attempts_arn     ON attempts (arn, id);
CREATE INDEX IF NOT EXISTS idx_attempts_started ON attempts (started_at);
-- no puzzle is ever given twice, to anyone
CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_layout ON attempts (layout);
CREATE INDEX IF NOT EXISTS idx_dist_last_login  ON distributors (last_login);
