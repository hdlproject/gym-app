CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  audience TEXT NOT NULL CHECK (audience IN ('all','trainers','trainees')),
  sender_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notifications_created_idx ON notifications(created_at DESC);

CREATE TABLE IF NOT EXISTS notification_reads (
  user_id TEXT PRIMARY KEY,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
