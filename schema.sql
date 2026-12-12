-- اختياري لقاعدة بيانات جديدة فقط.
-- لا تشغّل هذا الملف على قاعدة موجودة إلا بعد مراجعة مخططها.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id TEXT UNIQUE NOT NULL,
  username TEXT,
  first_name TEXT,
  language_code TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bot_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id TEXT,
  event_type TEXT NOT NULL,
  details TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS analysis_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_id TEXT,
  symbol TEXT NOT NULL,
  timeframe TEXT,
  status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
