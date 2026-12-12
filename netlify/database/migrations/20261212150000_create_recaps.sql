-- One saved recap per GitHub login: what /api/recap wrote (AI Gateway), served again to shared links (/u/<login>).
CREATE TABLE recaps (
  login    TEXT PRIMARY KEY,
  body     JSONB NOT NULL,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
