CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  cover_url TEXT,
  preferred_platform TEXT,
  exe_path TEXT,
  installed INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS game_platforms (
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  platform_game_id TEXT NOT NULL,
  install_dir TEXT,
  UNIQUE (platform, platform_game_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  ended_at INTEGER
);

CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  origin TEXT NOT NULL,
  platform TEXT,
  api_name TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon_url TEXT,
  rarity_pct REAL,
  xp INTEGER NOT NULL DEFAULT 0,
  UNIQUE (game_id, origin, api_name)
);

CREATE TABLE IF NOT EXISTS unlocks (
  achievement_id INTEGER PRIMARY KEY REFERENCES achievements(id) ON DELETE CASCADE,
  unlocked_at INTEGER NOT NULL,
  progress_current INTEGER,
  progress_total INTEGER
);

CREATE TABLE IF NOT EXISTS badges (
  id TEXT PRIMARY KEY,
  tier INTEGER NOT NULL DEFAULT 0,
  progress INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT,
  avatar_url TEXT,
  title TEXT,
  featured_badges TEXT,
  steam_id TEXT,
  xp_total INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sync_state (
  key TEXT PRIMARY KEY,
  value TEXT
);
