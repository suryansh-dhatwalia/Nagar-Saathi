-- NagarSaathi database schema (PostgreSQL 14+ / Amazon RDS for PostgreSQL).
--
-- Every content table has:
--   id          the record id the website uses (e.g. "lst-1766400000000-ab12")
--   data        the full record exactly as the website uses it (JSONB)
--   + columns   the fields the server filters, sorts or checks on, copied out of `data`
--               on every write, so they can be indexed and queried.
-- `data` keeps category-specific fields (temple timings, cinema seats, ...) without a
-- schema change each time a new form field is added.

-- ---------- People ----------

CREATE TABLE users (
  email          TEXT PRIMARY KEY,               -- Google-verified, lower case
  name           TEXT NOT NULL DEFAULT '',
  picture        TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE admin_users (
  id             SERIAL PRIMARY KEY,
  username       TEXT NOT NULL UNIQUE DEFAULT 'admin',
  password_hash  TEXT NOT NULL,                  -- bcrypt
  token_version  INTEGER NOT NULL DEFAULT 1,     -- bumped on password change: logs out old sessions
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE contributors (
  id              TEXT PRIMARY KEY,
  handle          TEXT NOT NULL,
  name            TEXT NOT NULL,
  phone           TEXT NOT NULL,
  area            TEXT NOT NULL DEFAULT '',
  points          INTEGER NOT NULL DEFAULT 0,
  approved_count  INTEGER NOT NULL DEFAULT 0,
  data            JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX contributors_handle_key ON contributors (lower(handle));
CREATE INDEX contributors_phone_idx ON contributors (phone);

-- ---------- Directory ----------

CREATE TABLE listings (
  id                  TEXT PRIMARY KEY,
  city                TEXT NOT NULL DEFAULT '',
  name                TEXT NOT NULL,
  category            TEXT NOT NULL,
  sub_category        TEXT NOT NULL DEFAULT '',
  locality            TEXT NOT NULL DEFAULT '',
  phone               TEXT NOT NULL DEFAULT '',
  contributor_handle  TEXT NOT NULL DEFAULT '',
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  data                JSONB NOT NULL,             -- includes photos (data URLs) and category fields
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX listings_status_idx ON listings (status, city);
CREATE INDEX listings_category_idx ON listings (category);

CREATE TABLE listing_reviews (
  id          TEXT PRIMARY KEY,
  listing_id  TEXT NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  user_email  TEXT NOT NULL,                     -- Google-verified on the server
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX listing_reviews_listing_idx ON listing_reviews (listing_id);

CREATE TABLE service_centres (
  id          TEXT PRIMARY KEY,
  city        TEXT NOT NULL DEFAULT '',
  name        TEXT NOT NULL,
  brand       TEXT NOT NULL DEFAULT '',
  category    TEXT NOT NULL DEFAULT '',
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE emergency_contacts (
  id          TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  number      TEXT NOT NULL,
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Jobs, blood donors & help ----------

CREATE TABLE job_seekers (
  id             TEXT PRIMARY KEY,
  city           TEXT NOT NULL DEFAULT '',
  name           TEXT NOT NULL,
  phone          TEXT NOT NULL DEFAULT '',
  qualification  TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  data           JSONB NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX job_seekers_status_idx ON job_seekers (status, city);

-- Blood donors, urgent blood requests and help requests ("welfare" in the website).
CREATE TABLE welfare_submissions (
  id                  TEXT PRIMARY KEY,
  city                TEXT NOT NULL DEFAULT '',
  type                TEXT NOT NULL CHECK (type IN ('donate_blood', 'need_blood', 'need_help')),
  name                TEXT NOT NULL,
  phone               TEXT NOT NULL DEFAULT '',
  blood_group         TEXT NOT NULL DEFAULT '',
  consent             BOOLEAN NOT NULL DEFAULT false,
  approved            BOOLEAN NOT NULL DEFAULT false,
  active              BOOLEAN NOT NULL DEFAULT true,  -- reserved: donor can deactivate their profile
  last_donation_date  DATE,                           -- reserved: donor's last blood donation
  data                JSONB NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX welfare_type_idx ON welfare_submissions (type, approved);

-- ---------- Used-items marketplace ----------

CREATE TABLE market_items (
  id            TEXT PRIMARY KEY,
  seller_email  TEXT NOT NULL,                   -- Google-verified on the server
  name          TEXT NOT NULL,
  price         INTEGER NOT NULL CHECK (price > 0),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  data          JSONB NOT NULL,                  -- includes photos (data URLs)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX market_items_status_idx ON market_items (status);
CREATE INDEX market_items_seller_idx ON market_items (seller_email);

-- ---------- Community ----------

CREATE TABLE community_posts (
  id            TEXT PRIMARY KEY,
  city          TEXT NOT NULL DEFAULT '',
  title         TEXT NOT NULL,
  author_email  TEXT NOT NULL,
  upvotes       INTEGER NOT NULL DEFAULT 1,
  data          JSONB NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE site_reviews (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,               -- one review per verified email
  rating      SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  hidden      BOOLEAN NOT NULL DEFAULT false,
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE suggestions (
  id          TEXT PRIMARY KEY,
  type        TEXT NOT NULL DEFAULT '',
  read        BOOLEAN NOT NULL DEFAULT false,
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Content managed by the admin ----------

CREATE TABLE news_items (
  id          TEXT PRIMARY KEY,
  city        TEXT NOT NULL DEFAULT '',
  title       TEXT NOT NULL,
  tag         TEXT NOT NULL DEFAULT '',
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE highlights (
  id          TEXT PRIMARY KEY,
  position    INTEGER NOT NULL DEFAULT 0,          -- order in the scroll bar
  active      BOOLEAN NOT NULL DEFAULT true,
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE testimonials (
  id          TEXT PRIMARY KEY,
  active      BOOLEAN NOT NULL DEFAULT true,
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Advertising ----------

CREATE TABLE ads (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL DEFAULT '',
  placement   TEXT NOT NULL DEFAULT 'both',
  start_date  TEXT NOT NULL DEFAULT '',            -- YYYY-MM-DD, as the website stores it
  end_date    TEXT NOT NULL DEFAULT '',
  data        JSONB NOT NULL,                       -- includes the poster image
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ad_inquiries (
  id          TEXT PRIMARY KEY,
  business    TEXT NOT NULL DEFAULT '',
  name        TEXT NOT NULL DEFAULT '',
  phone       TEXT NOT NULL DEFAULT '',
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Site settings, logs & analytics ----------

-- Key/value settings: adPricing, features, categoryOverrides, garmentOptions,
-- mistriContact, googleClientId, lastBackupAt.
CREATE TABLE site_settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE admin_log (
  id      BIGSERIAL PRIMARY KEY,
  at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  action  TEXT NOT NULL,
  detail  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX admin_log_at_idx ON admin_log (at DESC);

CREATE TABLE analytics_events (
  id       BIGSERIAL PRIMARY KEY,
  at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  type     TEXT NOT NULL,
  label    TEXT NOT NULL DEFAULT '',
  detail   TEXT NOT NULL DEFAULT '',
  session  TEXT NOT NULL DEFAULT ''
);
CREATE INDEX analytics_events_at_idx ON analytics_events (at DESC);
CREATE UNIQUE INDEX analytics_events_dedupe ON analytics_events (session, at, type, label, detail);

-- ---------- Starting data ----------

INSERT INTO emergency_contacts (id, label, number, data, created_at) VALUES
  ('em-1', 'Police Control', '112', '{"id":"em-1","label":"Police Control","number":"112","dept":"Sadar PS • 0374-2331100","color":"blue"}', now() - interval '5 seconds'),
  ('em-2', 'Fire Brigade', '101', '{"id":"em-2","label":"Fire Brigade","number":"101","dept":"Tinsukia Fire Station (24x7)","color":"rose"}', now() - interval '4 seconds'),
  ('em-3', 'Ambulance', '108', '{"id":"em-3","label":"Ambulance","number":"108","dept":"Mrityunjoy & Civil Hospital","color":"emerald"}', now() - interval '3 seconds'),
  ('em-4', 'Women & Child', '181', '{"id":"em-4","label":"Women & Child","number":"181","dept":"Sakhi Centre • Childline 1098","color":"amber"}', now() - interval '2 seconds'),
  ('em-5', 'APDCL Electricity', '1912', '{"id":"em-5","label":"APDCL Electricity","number":"1912","dept":"Tinsukia Power Fault Care","color":"amber"}', now() - interval '1 second');
