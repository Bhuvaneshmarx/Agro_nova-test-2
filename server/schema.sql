CREATE TABLE IF NOT EXISTS agro_records (id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('crop','soil','disease')), payload TEXT NOT NULL, updated_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS agro_config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
