# 03 Media: questions

## Open
(none: every question took its recommended default, below)

## Answered (default taken, 2026-12-08; the user asked to proceed without stopping)
- Q1 (Where files live, storage.md): Vantage keeps files only in binary columns of SQLite or
  Postgres and has no image resizing. Default: every file is written twice, to
  `data/uploads/<YYYY>/<MM>/` by a `cmd` script (`scripts/wp-uploads`, the skills' own
  ImageMagick recipe) for WordPress, and into `upload_file` rows in `data/local.sqlite`,
  served at `/wp-content/uploads/<relpath>` by a public `media:` route. Sizes are generated
  with ImageMagick through the same script. → specced
- Q2 (Fallback without ImageMagick, storage.md): original only, `sizes` empty, width/height
  when `sips` can tell (chunks.md Q6). → specced
- Q3 (Upload limit): 20 MB per file (Vantage's binary-cell limit), shown in the drop zone,
  instead of PHP's 2 MB on the reference. → specced
- Q4 (HEIC): stored as uploaded (not converted to JPEG as WordPress 6.7+ does); browsers
  other than Safari can't show them. → specced as `partly`
- Q5 (Insert from URL in the Add Media dialog): left out (it inserts an external image URL,
  no attachment row); can come back as a small extra. → specced as left out
- Q6 (Audio/video in posts): Insert Media inserts a plain link for audio/video/documents; the
  `[audio]`/`[video]` shortcodes are not written (chunks.md Q7 renders only caption and
  gallery). → specced
- Q7 (Search grid "Load more" vs infinite scroll): "Load more" button with the count, as
  WordPress 5.8+. → specced
- Q8 (Who may upload/edit/delete media): administrators and editors (chunk 01's rule until
  chunk 05 brings authors, who may upload and edit their own). → specced

## Postponed
(none)

## For the implementer to verify first (not questions for the user)
- V1: a `media:` route serving a row id that contains `/` (storage.md "Serving"); the
  fallback id form is written there.
- V2: `put_file` accepting files the cmd script wrote into the run's temp dir (not only
  `save_to_file` copies). Fallback: make one `save_to_file` copy per planned size as the
  output slots, as the thumbnail recipe does.
- V3: fixture record keys in `tests/fixtures/media.json` use each table's id column name
  (`ID`, `meta_id`, `option_id`); if the runner wants `id`, re-freeze with `test_freeze`.

## Implementer decisions (2026-12-08)
- I1 V1 (checked): a `media:` route can't serve an id with `/` (404, also `%2F`). `upload_file`
  keeps the path as its id (scenarios unchanged); a generated SQLite column
  `route_id = replace(id,'/','~')` and the read-only key `upload_file_served` serve
  `/wp-content/uploads/2026~12~x.jpg`. The web admin maps URLs with `uploadUrl` /
  `localizeUploads` / `globalizeUploads` (`web/admin/src/lib/media.ts`): stored HTML keeps
  WordPress's absolute URLs; the Visual tab and the Preview show the copy's route. FEEDBACK.md.
- I2 V2 (checked): `put_file` accepts the files the cmd script writes into the run's temp dir.
  On the desktop the run dirs are `~/Library/Caches/vantage-ui/files/vantage-run-*`; the `magick`
  service mounts that folder at the same path (Colima shares only `$HOME`), plus `data/uploads`
  and `scripts/`. ImageMagick runs in the service (Alpine `imagemagick` + jpeg/webp/heic/tiff
  modules + `jq`, `docker/magick/Dockerfile`); nothing installed on the Mac.
- I3 V3: the fixture already used the id column names; dates turned into text
  (`YYYY-MM-DD HH:MM:SS`, 01's D2) and `admin_identity` 1, 2 plus user 2 added.
- I4 File names in the metadata and `upload_file` ids come from the plan (lib/media.rhai), size by
  size; the command (and its stub) only says which sizes it wrote and their bytes.
- I5 File actions can't run inside `atomic` (FEEDBACK.md): `media_upload_finish` and
  `media_delete` are not `atomic: true`; the files are written first (upload) / removed last
  (delete) and the rows go in one `atomic { } rollback` block that cleans the files up. A failed
  upload leaves its staging row `pending` (cleared by "Clear failed uploads", older than an hour).
- I6 Sizes are made only for JPEG, PNG, GIF and WebP; AVIF, HEIC and ICO are stored as uploaded
  (encoders for them aren't in the image). EXIF orientation is applied (`-auto-orient`,
  `-rotated` copy) but `image_meta` keeps WordPress's empty defaults (`partly`).
- I7 A file whose bytes are another image type than its extension says is renamed to the real
  type (wp_check_filetype_and_ext); bytes that are no image refuse with the security message.
  Without ImageMagick nothing can be checked, so the upload is kept as is.
- I8 `files_route` needs a signing key: a random local one was generated into `.env`
  (`SECRET_FILES_ROUTE_KEY`, git-ignored, never shown); `base_url` is the API's dev address
  (the web keeps only path and query). Production needs its own secret (deploy chunk).
- I9 Delete asks with the browser's `confirm()` in WordPress's words, as the other lists of the
  web admin do (01–06), not an in-app dialog.
- I10 The type filter lists every group (Images, Audio, Video, Documents, Spreadsheets,
  Archives) even when none exist: one dropdown, no count query per group (perf budget).
- I11 Gallery shortcode attribute order: `link`, `columns`, `size`, `orderby`, then `ids`; only
  values that differ from the defaults are written.
- I12 Site Icon (06's postponed row): saved at once when chosen ("Site Icon updated."), the image
  as it is (no 512×512 crop: no image editing). Action `settings_site_icon_save`, scenario
  `media.yaml#site-icon`.
- I13 Screen Options for the library: screen `upload` (`upload_per_page`,
  `manageuploadcolumnshidden`, mode in `wp_media_library_mode`, default grid).
- I14 Desktop: `page/media.yaml` (binder over `admin_media`; toolbar Upload…, Clear failed
  uploads; rows Edit details…, Attach…, Detach, Set as / Remove featured image of post…, Delete
  Permanently) and `page/upload_files.yaml` (stored files, uploads in progress).
- I15 The list's Author is plain text (no per-author filter link); the date column says "N mins
  ago" within a day as WordPress, compared with the browser's clock.
- I16 Live check (2026-12-08, as tom, author): "Test 03 live upload.jpg" (3000×2000) through
  /media/new became attachment 86 with `-scaled` 2560×1707, six sizes, `original_image`, 8 files on
  disk and 8 `upload_file` rows; WordPress serves the files and resolves `?attachment_id=86`.
  Alt text saved from Edit Media (meta 131). Insert into post checked in the Visual/Text tabs
  without saving.

## Test records (in the original, "anything may change")
- attachment 86 "Test 03 live upload" (by tom, alt "Test 03 live alt"), files
  `data/uploads/2026/12/Test-03-live-upload*` (8), made by the copy (implementer's live check)
- post 39 "Test 03 post with media" (published, featured image 40), made with wp_insert_post
- attachments 40 ("Test 03 desc", parent 39, alt "Test 03 alt"), 41 ("Test-03-photo-1",
  unattached), 42 ("Test-03-small", unattached), made with media_handle_sideload
- files `data/uploads/2026/12/Test-03-*` (15 files: originals and sizes)

## FEEDBACK.md entry text (for the coordinator to add; not written by the analyst)

```markdown
## Files can't be stored in a folder, and images can't be resized
- **Wanted:** uploads that WordPress can still read: each file in `data/uploads/YYYY/MM/`
  (WordPress's `wp-content/uploads`), plus resized copies (thumbnail 150×150 cropped,
  medium 300, medium_large 768, large 1024, 1536, 2048, and a 2560 "-scaled" copy of big
  images) written beside it, as WordPress does on upload.
- **Tried:** a `type: binary` column on the `mysql` datasource (refused: mysql holds no
  bytes); looked for a folder store and an image resize function in the skills.
- **Happened:** files live only in binary cells of SQLite/Postgres (20 MB each); there is no
  file-system store, no S3/GCS store and no resize in Rhai.
- **Workaround (how):** a `cmd` datasource (`scripts/wp-uploads`) run as a "read" from the
  upload action: it writes the original into `data/uploads`, makes the sizes with ImageMagick
  (`magick` on PATH locally, installed in the deploy image), and copies each output into the
  run's temp dir, from where `put_file` stores it in `upload_file` (SQLite) for the public
  `media:` route. Every file exists twice. Without ImageMagick only the original is kept.
- **What would remove it:** a folder-backed file store for binary columns (a `files:`
  datasource with a root folder and a path column as the id), and an image transform op
  beside `put_file` (`resize`, `crop`, `auto_orient`, `quality`, output format), usable in
  scenario tests.
```
