CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY,
  sender_id TEXT NOT NULL,
  sender_role user_role NOT NULL,
  recipient_id TEXT NOT NULL,
  recipient_role user_role NOT NULL,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS chat_messages_sender_idx ON chat_messages(sender_id, recipient_id, created_at);
CREATE INDEX IF NOT EXISTS chat_messages_recipient_idx ON chat_messages(recipient_id, sender_id, created_at);

CREATE TABLE IF NOT EXISTS chat_reads (
  user_id TEXT NOT NULL,
  partner_id TEXT NOT NULL,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, partner_id)
);
