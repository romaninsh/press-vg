# Where files live, how they are served and resized

The question the chunk hinges on: can Vantage store a file to a folder and resize images?

## What the user sees
Nothing directly. Every image in the admin and on the public site is a URL like
`http://localhost:8080/wp-content/uploads/2026/12/Test-03-photo-300x225.jpg`. Post content
(written by WordPress or by us) holds those absolute URLs inside `<img src>` and `srcset`.

## What the original's code does
- wp-includes/functions.php:wp_upload_dir: base dir `wp-content/uploads`, base URL
  `siteurl + /wp-content/uploads` (options `upload_path` and `upload_url_path` are empty here),
  sub-folder `/YYYY/MM` when `uploads_use_yearmonth_folders` is `1`.
- wp-admin/includes/file.php:_wp_handle_upload moves the upload to
  `<basedir>/<subdir>/<unique name>`; wp-admin/includes/image.php:wp_create_image_subsizes
  writes one resized file per registered size beside it (`<name>-<w>x<h>.<ext>`) with GD or
  Imagick (the reference container has both).
- Files are plain public files: anyone with the URL gets them, whatever the post's status.

## What the database shows
Only paths. `_wp_attached_file` = `2026/12/Test-03-photo.jpg` (relative to the uploads base),
`_wp_attachment_metadata.sizes.*.file` = bare file names in the same folder, `guid` = the
absolute URL of the original. The bytes are on disk only: after the sideload test,
`data/uploads/2026/12/` held 15 files for 3 uploads (originals plus 5, 5 and 2 sizes).

## What Vantage can and can't do (from the skills, checked 2026-12-08)
- **Store a file in a folder: no, not built in.** Files live only in a `type: binary` column of
  a SQLite or Postgres table, up to 20 MB each (`vantage-limits` "Files on local disk, S3 or
  GCS": not possible; `vantage-actions/references/files.md`). MySQL can't hold binary columns,
  so the bytes can't go into WordPress's database either.
- **Resize images: no, not built in.** The documented way is ImageMagick run through a `cmd`
  datasource on a run's temp files (`files.md`, "Thumbnails with ImageMagick";
  `vantage-persistence-cmd`, `run_in:` a composer service).
- **Serve a file: yes**, from a binary column through an API `media:` route (`access: public`),
  at `<route><row id>` (`vantage-api/references/media.md`).
- **Upload from a browser: yes**, `presign_put` into an empty binary cell of a SQLite row, then
  a confirm action (`files.md`, "Upload from a browser"). On the desktop a `type: file` form
  field and `put_file`.
- **A `cmd` script can write anywhere it is allowed to**: it runs from the project root with
  `PATH` and `HOME`. The skill's own thumbnail recipe uses exactly this (a cmd "read" that runs
  ImageMagick and writes a file). That is the proven workaround for both gaps.

## Anti-patterns
- None in WordPress's storage itself. Its uploads folder is the contract with WordPress (the
  reference install mounts `data/uploads` as `wp-content/uploads`, BRIEF/Q6), so we keep it.

## What Vantage already does
- Serving: `media:` route `/wp-content/uploads/` over `upload_file.content`, `access: public`,
  `cache: 86400`; nothing to build.
- Browser upload: `presign_put` + a confirm action, `files_route:` in `application.yaml`.
- Desktop upload: `type: file` form field + `put_file`.
- Running ImageMagick: a `cmd` datasource, `scripts/wp-uploads`, with `magick` on `PATH`
  locally and installed in the deploy image.

## Our design

Two copies of every file, kept in step by the actions that write them:

1. **`data/uploads/<relpath>` on disk**: for WordPress (and for anything else that reads the
   uploads folder). Written and removed only by `scripts/wp-uploads`.
2. **`upload_file` rows in the copy's own SQLite (`data/local.sqlite`)**: what the copy serves.
   The copy never reads the disk copy at run time, except in `ingress.sh` (below).

### Tables (datasource `local`, built by `tests/schema.sql`)
- `upload_file`: one row per file on disk.
  `id` TEXT = the path relative to the uploads base (`2026/12/Test-03-photo-300x225.jpg`),
  `attachment_id` INTEGER (wp_posts.ID), `size_name` TEXT (`full`, `thumbnail`, `medium`,
  `medium_large`, `large`, `1536x1536`, `2048x2048`, `original_image`), `content_type` TEXT,
  `size` INTEGER (bytes), `width`/`height` INTEGER (null for non-images), `created_at` TEXT,
  `content` BLOB. Index on `attachment_id`.
- `upload_staging`: a browser or desktop upload before it becomes an attachment.
  `id` TEXT (uuid_v7), `name` TEXT (the file name as picked), `content_type` TEXT, `size`
  INTEGER, `post_id` INTEGER (0 = Media Library), `user_id` INTEGER, `state` TEXT
  (`pending`, `done`, `failed`), `error` TEXT, `attachment_id` INTEGER, `created_at` TEXT,
  `content` BLOB.
- Table keys `upload_file`, `upload_staging` (`table/upload_file.yaml`,
  `table/upload_staging.yaml`), `deny: { actions: [insert, update, delete] }` for API clients
  only (entities); the actions write them.

### The command (datasource `uploads`, `type: cmd`, `command: ./scripts/wp-uploads`)
Table key `upload_run` (`table/upload_run.yaml`): conditions carry the operation, the script
answers one JSON row. Only these ops; the script refuses any path outside `data/uploads` or a
run temp dir (contains `/vantage-run-`, no `..`), and never overwrites an existing file.

| op (`where("op", …)`) | other conditions | does | returns |
|---|---|---|---|
| `probe` | `input` (temp path) | `magick identify` on the first frame: format, width, height, EXIF orientation. Non-images: format `""` | `#{ id, format, mime, width, height, orientation }` |
| `process` | `input`, `dir` (`2026/12`), `plan` (JSON text, below) | `mkdir -p data/uploads/<dir>`; refuses when any target exists; copies the original (or writes the scaled/rotated "full" when the plan says so); writes each size with `magick <input> -auto-orient [-crop cw x ch + sx + sy +repage] -resize WxH! -quality 82 -strip <out>`; also writes each output into the input's temp dir so `put_file` can read it | `#{ id, files: [#{ name, path, bytes }] }` |
| `remove` | `files` (JSON array of relpaths) | deletes those files under `data/uploads` (missing ones ignored) | `#{ id, removed }` |

`plan` is computed in Rhai (`lib/media.rhai`, testable): `#{ full: #{ file, mode: "copy"|"scale"|"rotate", w, h }, sizes: [#{ name, file, w, h, crop: [cw, ch, sx, sy] or () }] }`.

Three thin actions wrap the command so scenario tests can stub them (tests can't run a cmd):
`media_probe_file(path)`, `media_process_file(staging_id, input, dir, plan)` (runs `process`,
then `put_file`s every output into new `upload_file` rows and returns the byte counts),
`media_remove_files(files)`.

### Without ImageMagick (the fallback, Q6)
`probe` falls back to `sips -g pixelWidth -g pixelHeight` (macOS) and then to "unknown size".
When `magick` is missing, `process` copies the original only and answers `files` with just
`full`; `_wp_attachment_metadata` then has `width`/`height` when known and `sizes` empty
(`a:0:{}`), exactly what WordPress writes when no editor is available. WordPress itself then
serves the full image wherever a size is asked for (image_downsize falls back to full), and
so does our site (chunk 07).

### Serving
- `api/admin.yaml` and `api/site.yaml` both get
  `media: { /wp-content/uploads/: { table: upload_file, column: content, content_type: content_type, access: public, cache: 86400 } }`.
  The URL of a file is then the same path as in WordPress: `/wp-content/uploads/2026/12/x.jpg`.
- **Must verify first (implementer, layer 1):** that a media route serves a row id containing
  `/` (`curl -i <api>/wp-content/uploads/2026/12/<file>`). If ids with `/` are refused, use
  the id with `/` replaced by `~` (`2026~12~x.jpg`, `~` never appears in a WordPress upload
  name after sanitize_file_name) and have both web apps map a WordPress upload URL to the
  route with one helper (`uploadUrl(relpath)` in each app's `src/lib/media.ts`).
- Both web apps rewrite absolute upload URLs in stored HTML (`{siteurl}/wp-content/uploads/…`)
  to the route path before rendering (chunk 07 `notes/content-rendering.md`; the admin editor
  does the same for its preview).
- `rate_limit` on the site API: `burst` at least 100 (a gallery page loads many images,
  `media.md` "The answer").

### Files WordPress or the seed wrote (sync)
`ingress.sh` gets a second step, run on every start and idempotent: for each file under
`data/uploads` with no `upload_file` row, insert one with `sqlite3`'s `readfile()`
(`attachment_id` and `size_name` from the attachment's `_wp_attached_file` /
`_wp_attachment_metadata` are not known to `sqlite3`; leave them null; the `admin_media`
reads don't need them, `media_delete` finds rows by `id` from the metadata). Files over 20 MB
are skipped with a line on stderr. This keeps uploads made in the reference WordPress
visible in the copy after a restart.

### Deployment
The deploy image installs `imagemagick` (`vantage-deploy`); `data/uploads` and
`data/local.sqlite` are volumes. Noted for chunk 11/deploy, nothing to do in this chunk.

## How it is checked
- Structure: `run_data_script` reads `upload_file` rows after a desktop upload; `curl -I`
  on the media route answers 200 `image/jpeg`.
- The cmd ops: run `scripts/wp-uploads` by hand with `env -i PATH="$PATH" HOME="$HOME"`.
- Business logic (names, sizes, rows): `tests/scenarios/media.yaml` with the three wrapper
  actions stubbed.
