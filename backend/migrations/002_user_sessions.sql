-- Citizen sessions (after Google sign-in). The browser holds a random token in an HttpOnly
-- cookie; only its SHA-256 hash is stored here, so a database leak does not leak sessions.
-- A session ends when it expires, when the user logs out, or when it is revoked.

CREATE TABLE user_sessions (
  token_hash   TEXT PRIMARY KEY,
  email        TEXT NOT NULL REFERENCES users (email) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL,
  revoked_at   TIMESTAMPTZ
);

CREATE INDEX user_sessions_email_idx ON user_sessions (email);
