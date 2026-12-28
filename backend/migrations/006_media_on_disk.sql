-- Photos and business videos are now ordinary files on the server's disk (MEDIA_DIR), so the
-- short-lived database table for videos is no longer used.
DROP TABLE IF EXISTS media_files;
