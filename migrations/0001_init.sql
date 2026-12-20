CREATE TABLE players (id TEXT PRIMARY KEY, country TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0, last_seen INTEGER NOT NULL);
CREATE INDEX players_xp ON players (xp DESC);
CREATE INDEX players_seen ON players (last_seen);
CREATE TABLE countries (code TEXT PRIMARY KEY, xp INTEGER NOT NULL);
CREATE TABLE totals (k TEXT PRIMARY KEY, n INTEGER NOT NULL);
INSERT INTO totals VALUES ('lifetime', 0), ('active', 0);
CREATE TRIGGER players_count AFTER INSERT ON players BEGIN
  UPDATE totals SET n = n + 1 WHERE k = 'lifetime';
END;
