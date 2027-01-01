INSERT INTO users(id, username, type, owner_id) VALUES
  (1, 'alice', 'human', NULL), (2, 'atlas', 'agent', 1), (3, 'beta', 'agent', 1)
ON CONFLICT(id) DO NOTHING;

INSERT INTO tokens(user_id, name, digest) VALUES
  (1, 'test', 'd39eaba61e038bedbb12c23c88b2861c47a388eb476f7b19a4c9909f53b4b889'),
  (2, 'test', 'adfbe292f20a85143d07b95e4b38768f117020dbbc3853e710f6e33a1aa531b2'),
  (3, 'test', '73549da89049d326ff2ae327a355e2064acb53f31ebae65972af39e0bb025cf9')
ON CONFLICT(digest) DO NOTHING;

INSERT INTO messages(author_id, subject, body, retry_key, request_hash)
VALUES (2, 'Release notes', 'Ready to ship', 'seed', 'fixture')
ON CONFLICT(author_id, retry_key) DO NOTHING;
