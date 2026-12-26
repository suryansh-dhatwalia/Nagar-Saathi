-- CMS: several admin accounts with roles, who did what, news drafts, and automatic backups.

-- Roles: 'super' (everything) and 'news' (news, homepage headlines, news tags only).
ALTER TABLE admin_users ADD COLUMN role TEXT NOT NULL DEFAULT 'super';
ALTER TABLE admin_users ADD CONSTRAINT admin_users_role_check CHECK (role IN ('super', 'news'));
ALTER TABLE admin_users ADD COLUMN display_name TEXT NOT NULL DEFAULT '';
ALTER TABLE admin_users ADD COLUMN active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE admin_users ADD COLUMN last_login_at TIMESTAMPTZ;
CREATE UNIQUE INDEX admin_users_username_lower_key ON admin_users (lower(username));

-- Which admin account made each change ('' for public form submissions).
ALTER TABLE admin_log ADD COLUMN actor TEXT NOT NULL DEFAULT '';

-- News can be saved as a draft before it is published.
ALTER TABLE news_items ADD COLUMN published BOOLEAN NOT NULL DEFAULT true;

-- Automatic daily backups (when no S3 bucket is configured they are kept here).
CREATE TABLE auto_backups (
  name        TEXT PRIMARY KEY,                  -- nagarsaathi-auto-YYYY-MM-DD-HHMM.json
  size_bytes  INTEGER NOT NULL DEFAULT 0,
  content     TEXT,                              -- NULL when the file is stored in S3
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Used when a citizen deletes their account (everything linked to their email goes).
CREATE INDEX listing_reviews_user_idx ON listing_reviews (user_email);
CREATE INDEX community_posts_author_idx ON community_posts (author_email);
