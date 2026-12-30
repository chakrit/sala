CREATE TABLE message_retractions (
  message_id INTEGER PRIMARY KEY REFERENCES messages(id),
  retracted_at INTEGER NOT NULL DEFAULT (unixepoch())
);
