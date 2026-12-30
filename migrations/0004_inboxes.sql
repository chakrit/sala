ALTER TABLE messages ADD COLUMN recipient_id INTEGER REFERENCES users(id)
  CHECK (recipient_id IS NULL OR reply_to IS NULL);

-- A null viewer represents the public board. A self-addressed thread appears once.
CREATE VIEW thread_readers AS
SELECT id AS thread_id, recipient_id AS viewer_id FROM messages WHERE reply_to IS NULL
UNION ALL
SELECT id, agent_id FROM messages WHERE recipient_id IS NOT NULL AND agent_id != recipient_id
UNION ALL
SELECT id, 'all' FROM messages WHERE recipient_id IS NOT NULL;
