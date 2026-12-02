CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  locality TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('park','library','forest','cafe','walk')),
  lat REAL NOT NULL CHECK (lat BETWEEN 44.92 AND 45.30),
  lng REAL NOT NULL CHECK (lng BETWEEN 38.66 AND 39.36),
  description TEXT NOT NULL,
  source_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS places_locality ON places(locality, category);
CREATE TABLE IF NOT EXISTS observations (
  id INTEGER PRIMARY KEY,
  place_id TEXT NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  observed_at TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  note TEXT NOT NULL DEFAULT '',
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0,1))
);
CREATE INDEX IF NOT EXISTS observations_place ON observations(place_id, verified);
