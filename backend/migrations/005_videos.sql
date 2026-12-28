-- Business videos are stored in the database itself (no separate file storage).
-- Uploads start unclaimed; submitting the listing claims them. Unclaimed uploads older than
-- 2 days (abandoned forms) are deleted automatically by the server.
CREATE TABLE media_files (
  key         TEXT PRIMARY KEY,                  -- videos/unclaimed/<uuid>.mp4 → videos/listings/<uuid>.mp4
  mime        TEXT NOT NULL,
  size_bytes  INTEGER NOT NULL,
  data        BYTEA NOT NULL,
  claimed     BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Videos are already compressed: store them uncompressed so playback can read just a part (seeking).
ALTER TABLE media_files ALTER COLUMN data SET STORAGE EXTERNAL;
