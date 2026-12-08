PRAGMA foreign_keys = ON;

-- Sign-in sessions of the web admin. Kept out of the WordPress MySQL database, whose
-- structure stays unchanged. user_id is wp_users.ID (another database: no foreign key).
-- id is the SHA-256 of the token. expires_at: 12 hours after sign-in.
CREATE TABLE IF NOT EXISTS session (
  id           TEXT PRIMARY KEY,
  user_id      INTEGER NOT NULL,
  user_login   TEXT,
  display_name TEXT,
  role         TEXT,
  -- every capability of the person at sign-in, ",cap1,cap2,...," (chunk 05)
  caps         TEXT,
  expires_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+12 hours'))
);

-- Chunk 03 media. Every file of data/uploads, once more as bytes the copy serves itself
-- (api media route /wp-content/uploads/<id>). id = the path under the uploads folder
-- (`2026/12/photo-300x225.jpg`). attachment_id is wp_posts.ID (another database: no foreign
-- key); NULL for files ingress.sh found on disk. size_name: full, thumbnail, medium, ...
CREATE TABLE IF NOT EXISTS upload_file (
  id            TEXT PRIMARY KEY,
  attachment_id INTEGER,
  size_name     TEXT,
  content_type  TEXT,
  size          INTEGER,
  width         INTEGER,
  height        INTEGER,
  created_at    TEXT,
  content       BLOB,
  -- the id as the media route serves it: a route id can't contain `/` (checked 2026-12-08)
  route_id      TEXT GENERATED ALWAYS AS (replace(id, '/', '~')) VIRTUAL
);
CREATE INDEX IF NOT EXISTS upload_file_attachment ON upload_file (attachment_id);
CREATE INDEX IF NOT EXISTS upload_file_route ON upload_file (route_id);

-- A browser or desktop upload before it becomes an attachment (media_upload_start/_finish).
-- post_id 0 = the Media Library. state: pending, failed.
CREATE TABLE IF NOT EXISTS upload_staging (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  content_type  TEXT,
  size          INTEGER,
  post_id       INTEGER NOT NULL DEFAULT 0,
  user_id       INTEGER,
  state         TEXT NOT NULL DEFAULT 'pending',
  error         TEXT,
  attachment_id INTEGER,
  created_at    TEXT,
  content       BLOB
);

-- Chunk 11: Twenty Twenty-Five's style variations, the exact post_content WordPress stores for
-- each (generated once by tests/tt5-style-variations.php into tests/tt5-style-variations.sql).
-- colors: base, contrast, accent-1 ... accent-6, comma-separated.
CREATE TABLE IF NOT EXISTS style_variation (
  slug          TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  sort          INTEGER NOT NULL DEFAULT 0,
  colors        TEXT,
  heading_font  TEXT,
  body_font     TEXT,
  content       TEXT NOT NULL
);
