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
  ended_at INTEGER,
  last_seen INTEGER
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
  progress_total INTEGER,
  -- RetroAchievements: feita no modo hardcore
  hardcore INTEGER NOT NULL DEFAULT 0
);

-- quanto falta nas conquistas com barra (Steam); as que não têm linha não dizem o progresso
CREATE TABLE IF NOT EXISTS achievement_progress (
  achievement_id INTEGER PRIMARY KEY REFERENCES achievements(id) ON DELETE CASCADE,
  current REAL NOT NULL,
  total REAL NOT NULL
);

-- nota "Onde fiquei" de cada jogo (notes.ts): '' = apagada; own_* = a deste aparelho, se a que vale veio de outro
CREATE TABLE IF NOT EXISTS game_notes (
  game_id INTEGER PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  at INTEGER NOT NULL,
  device TEXT,
  own_text TEXT,
  own_at INTEGER
);

-- conquistas que o jogador segue no overlay
CREATE TABLE IF NOT EXISTS followed_achievements (
  achievement_id INTEGER PRIMARY KEY REFERENCES achievements(id) ON DELETE CASCADE,
  added_at INTEGER NOT NULL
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

-- desbloqueios novos, pela ordem em que a app os viu (pop-up de conquista)
CREATE TABLE IF NOT EXISTS unlock_feed (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  achievement_id INTEGER NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  detected_at INTEGER NOT NULL
);

CREATE TRIGGER IF NOT EXISTS unlock_feed_on_insert AFTER INSERT ON unlocks
BEGIN
  INSERT INTO unlock_feed (achievement_id, detected_at)
  VALUES (NEW.achievement_id, CAST(strftime('%s', 'now') AS INTEGER));
END;

-- página da loja (Acerca de, galeria, requisitos); json NULL = a loja não tem página
CREATE TABLE IF NOT EXISTS game_details (
  app_id INTEGER PRIMARY KEY,
  fetched_at INTEGER NOT NULL,
  json TEXT
);

-- separador Comprar: preços por fonte (Steam, Allkeyshop, GG.deals), cada uma com a sua hora
CREATE TABLE IF NOT EXISTS game_prices (
  game_id INTEGER PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,
  json TEXT NOT NULL
);

-- catálogo da Allkeyshop (nome normalizado → id do jogo), descarregado só quando falta um jogo
CREATE TABLE IF NOT EXISTS aks_catalog (
  norm TEXT PRIMARY KEY,
  id INTEGER NOT NULL,
  name TEXT NOT NULL
);

-- Descobrir: preços de jogos que não estão na biblioteca (lista de desejos, promoções), por fonte, cada uma com a sua hora.
-- key: "app:<appid Steam>" ou "title:<nome normalizado>"
CREATE TABLE IF NOT EXISTS price_cache (
  key TEXT PRIMARY KEY,
  json TEXT NOT NULL
);

-- Descobrir: lista de desejos (importada da Steam ou juntada na app), com preço alvo e alerta
CREATE TABLE IF NOT EXISTS wishlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  app_id INTEGER UNIQUE,
  title TEXT NOT NULL,
  image_url TEXT,
  -- 'steam' (da lista da Steam) ou 'app' (juntado na app)
  source TEXT NOT NULL,
  added_at INTEGER NOT NULL,
  target REAL,
  alert INTEGER NOT NULL DEFAULT 1,
  -- tirado na app: a importação da Steam não o volta a pôr
  hidden INTEGER NOT NULL DEFAULT 0,
  -- melhor preço do último alerta (para não repetir o mesmo aviso)
  alerted_price REAL
);

-- Desafios da semana e do mês (Início)
CREATE TABLE IF NOT EXISTS challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- 'semana' ou 'mes'
  period TEXT NOT NULL,
  -- "2026-W52" ou "2026-12"
  period_key TEXT NOT NULL,
  slot INTEGER NOT NULL,
  kind TEXT NOT NULL,
  target INTEGER NOT NULL,
  -- estado no momento em que o desafio apareceu (só conta o que vem depois)
  baseline TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  progress INTEGER NOT NULL DEFAULT 0,
  completed_at INTEGER,
  xp INTEGER NOT NULL,
  reward_title TEXT,
  -- substituído por "Trocar"
  replaced INTEGER NOT NULL DEFAULT 0,
  -- fim do período (segundos): o que acontece depois já não conta
  ends_at INTEGER NOT NULL,
  -- já mostrou o pop-up de desafio cumprido
  notified INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS challenges_period ON challenges (period, period_key);
