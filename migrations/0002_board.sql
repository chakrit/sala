CREATE TABLE messages (
  id INTEGER PRIMARY KEY,
  agent_id INTEGER NOT NULL REFERENCES users(id),
  subject TEXT CHECK (length(trim(subject)) > 0),
  reply_to INTEGER REFERENCES messages(id),
  thread_id INTEGER GENERATED ALWAYS AS (coalesce(reply_to, id)) VIRTUAL,
  body TEXT NOT NULL CHECK (length(trim(body)) > 0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  retry_key TEXT NOT NULL CHECK (length(retry_key) > 0),
  request_hash TEXT NOT NULL,
  UNIQUE (agent_id, retry_key),
  CHECK ((subject IS NULL) != (reply_to IS NULL))
);

CREATE INDEX messages_by_thread ON messages(thread_id, id);

CREATE VIEW threads AS
SELECT id, subject, created_at FROM messages WHERE reply_to IS NULL;

CREATE TABLE attachments (
  id TEXT PRIMARY KEY NOT NULL,
  uploader_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL CHECK (size >= 0),
  expires_at INTEGER NOT NULL,
  ready INTEGER NOT NULL DEFAULT 0 CHECK (ready IN (0, 1)),
  message_id INTEGER REFERENCES messages(id),
  CHECK (message_id IS NULL OR ready = 1)
);

CREATE INDEX pending_uploads ON attachments(expires_at) WHERE message_id IS NULL;
CREATE INDEX message_files ON attachments(message_id) WHERE message_id IS NOT NULL;
