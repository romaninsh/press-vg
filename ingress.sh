#!/bin/sh
# Build data/local.sqlite (sign-in sessions, uploaded files) when it is missing or empty. A file
# with content is left alone, apart from the steps below, which are idempotent.
set -eu
cd "$(dirname "$0")"
mkdir -p data data/uploads
if [ ! -s data/local.sqlite ]; then
  sqlite3 data/local.sqlite < tests/schema.sql
  sqlite3 data/local.sqlite < tests/seed.sql
  echo "data/local.sqlite built"
else
  # columns added to existing tables, then tables added by later chunks (CREATE ... IF NOT EXISTS)
  if [ -n "$(sqlite3 data/local.sqlite "SELECT 1 FROM sqlite_master WHERE name = 'upload_file'")" ] &&
     [ -z "$(sqlite3 data/local.sqlite "SELECT 1 FROM pragma_table_xinfo('upload_file') WHERE name = 'route_id'")" ]; then
    sqlite3 data/local.sqlite "ALTER TABLE upload_file ADD COLUMN route_id TEXT GENERATED ALWAYS AS (replace(id, '/', '~')) VIRTUAL"
  fi
  sqlite3 data/local.sqlite < tests/schema.sql
fi

# Chunk 11: the style variations (generated data, replaced whole on every run).
sqlite3 data/local.sqlite < tests/tt5-style-variations.sql

# Chunk 03: every file under data/uploads (written by WordPress, the seed or an older copy) gets
# an upload_file row, so the copy serves it at /wp-content/uploads/<path>. Rows that exist are
# left alone; files over 20 MB (the binary-cell limit) are skipped with a line on stderr.
# Spec: agents/chunks/03-media/notes/storage.md "Files WordPress or the seed wrote".
find data/uploads -type f ! -name '.*' ! -path '*/.*' | while IFS= read -r f; do
  rel=${f#data/uploads/}
  bytes=$(wc -c < "$f" | tr -d ' ')
  if [ "$bytes" -gt 20971520 ]; then
    echo "ingress: $rel is over 20 MB, not served by the copy" >&2
    continue
  fi
  ext=$(printf '%s' "${rel##*.}" | tr 'A-Z' 'a-z')
  case "$ext" in
    jpg|jpeg|jpe) ct=image/jpeg ;; png) ct=image/png ;; gif) ct=image/gif ;; webp) ct=image/webp ;;
    avif) ct=image/avif ;; heic) ct=image/heic ;; heif) ct=image/heif ;; ico) ct=image/x-icon ;;
    pdf) ct=application/pdf ;; txt) ct=text/plain ;; csv) ct=text/csv ;;
    mp3|m4a) ct=audio/mpeg ;; ogg) ct=audio/ogg ;; wav) ct=audio/wav ;; flac) ct=audio/flac ;;
    mp4|m4v) ct=video/mp4 ;; mov) ct=video/quicktime ;; webm) ct=video/webm ;; ogv) ct=video/ogg ;;
    zip) ct=application/zip ;; *) ct=application/octet-stream ;;
  esac
  q=$(printf '%s' "$rel" | sed "s/'/''/g")
  p=$(printf '%s' "$f" | sed "s/'/''/g")
  sqlite3 data/local.sqlite "INSERT INTO upload_file (id, size_name, content_type, size, created_at, content)
    SELECT '$q', NULL, '$ct', $bytes, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), readfile('$p')
    WHERE NOT EXISTS (SELECT 1 FROM upload_file WHERE id = '$q');"
done
