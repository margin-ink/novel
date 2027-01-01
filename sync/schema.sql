CREATE TABLE IF NOT EXISTS reading_shelves (
  pairing_hash TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  state TEXT NOT NULL
);
