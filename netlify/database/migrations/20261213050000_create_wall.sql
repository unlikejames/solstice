-- The wall of people who have unwrapped their year (shown beside the story on desktop).
-- key_hash: the browser that added a name keeps a random key; only that key can take the name off.
CREATE TABLE wall (
  login TEXT PRIMARY KEY,
  avatar TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX wall_recent ON wall (added_at DESC) WHERE NOT hidden;
