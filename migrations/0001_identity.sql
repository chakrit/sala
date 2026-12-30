CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE
    CHECK(length(username) BETWEEN 1 AND 32 AND username NOT GLOB '*[^a-zA-Z0-9_-]*'),
  type TEXT NOT NULL,
  owner_id INTEGER REFERENCES users(id),
  CHECK((type = 'human' AND owner_id IS NULL) OR
        (type = 'agent' AND owner_id IS NOT NULL))
);

CREATE INDEX agents_by_owner ON users(owner_id);

CREATE TRIGGER human_owner BEFORE INSERT ON users
WHEN NEW.type = 'agent' AND NEW.owner_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'Expected a human owner')
  WHERE NOT EXISTS (SELECT 1 FROM users WHERE id = NEW.owner_id AND type = 'human');
END;

CREATE TABLE tokens (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 64),
  digest TEXT NOT NULL UNIQUE CHECK(length(digest) = 64),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  revoked_at INTEGER
);

CREATE UNIQUE INDEX active_token_names ON tokens(user_id, name)
  WHERE revoked_at IS NULL;
