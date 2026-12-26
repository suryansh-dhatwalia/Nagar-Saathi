-- Blood donors belong to the Google-verified email that registered them, so only that person
-- can turn their profile off/on or update their last donation date. Older donors have no owner
-- (''): the admin manages those.

ALTER TABLE welfare_submissions ADD COLUMN owner_email TEXT NOT NULL DEFAULT '';
CREATE INDEX welfare_owner_idx ON welfare_submissions (owner_email) WHERE owner_email <> '';
