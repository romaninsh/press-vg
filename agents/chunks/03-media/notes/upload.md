# Upload: files, names, sizes and the attachment rows

## What the user sees
- **Media > Add Media File** (`/wp-admin/media-new.php`): heading "Upload Media", a dashed
  drop zone "Drop files to upload" / "or" / button "Select Files", the line "Maximum upload
  file size: 2 MB." (PHP's limit on the reference; ours says 20 MB). Each file gets a row
  with a progress bar, then its thumbnail, title, "Copy URL to clipboard" and "Edit". Errors
  show in the row: "“x.exe” has failed to upload. Sorry, you are not allowed to upload this
  file type."
- **Library grid "Add Media File"** opens the same drop zone above the grid; new items appear
  first in the grid as they finish.
- **Editor "Add Media" > Upload files** tab: same zone; uploads are attached to the post.
- Several files at once (picker multi-select or drop); each is uploaded on its own.

## What the original's code does
- wp-admin/includes/media.php:media_handle_upload
  - `$time` = now (site time), but when uploading for a post that is not a `page` and whose
    `post_date` year > 0, `$time` = that post's `post_date` → the folder is the post's month.
  - title = the picked name without extension, `sanitize_text_field` (strip tags, collapse
    whitespace, trim). Images: an IPTC title replaces it, IPTC caption → `post_excerpt`, IPTC
    alt → `_wp_attachment_image_alt` (wp_read_image_metadata).
  - wp_insert_attachment(post_mime_type, guid = file URL, post_parent, post_title,
    post_content '', post_excerpt '').
- wp-admin/includes/file.php:_wp_handle_upload: checks the type with
  wp_check_filetype_and_ext (extension in get_allowed_mime_types; for images the real type
  from the bytes must match, else "Sorry, this file type is not permitted for security
  reasons." / the extension is corrected), the size against the PHP limit, then
  wp_unique_filename in `<uploads>/<YYYY>/<MM>`.
- wp-includes/formatting.php:sanitize_file_name: remove accents; drop
  `? [ ] / \ = < > : ; , ' " & $ # * ( ) | ~ \` ! { } % + ’ « » ” “` and NUL; `%20` and `+` → `-`;
  runs of whitespace and `-` → one `-`; collapse `..`; trim `.-_`; a name that is only an
  extension becomes `unnamed-file.<ext>`; extra inner extensions that are 2–5 letters and not
  an allowed type get `_` appended (`file.php.jpg` → `file.php_.jpg`).
- wp-includes/functions.php:wp_unique_filename: if the base already ends in
  `-<w>x<h>`, `-scaled` or `-rotated`, start at `-1`. While `<name>.<ext>` (or its lowercased
  extension) exists, append `-1`, `-2`, … Then, against the folder listing, while any existing
  file is `<base>-(<w>x<h>|scaled|rotated).<ext>` (_wp_check_existing_file_names), bump the
  number again. The extension is lowercased in the result when it differed.
- wp-includes/post.php:wp_unique_post_slug: an attachment slug must be unique across **all**
  post types and not be a feed name (`feed rdf rss rss2 atom`) or `embed`; suffix `-2`, `-3`…
- wp-admin/includes/image.php:wp_create_image_subsizes
  - Threshold 2560: if width or height > 2560, the image is resized to fit 2560×2560 and saved
    as `<name>-scaled.<ext>`; `_wp_attached_file` points at it, `original_image` in the metadata
    keeps the uploaded name. Else, if EXIF orientation ≠ 1, a rotated copy `<name>-rotated.<ext>`
    becomes the full image the same way.
  - Sizes in this order: `medium`, `large`, `thumbnail`, `medium_large`, then the rest of the
    registered sizes (`1536x1536`, `2048x2048`, from wp-includes/media.php:
    _wp_add_additional_image_sizes). Widths/heights/crop from options
    `thumbnail_size_w/h` + `thumbnail_crop`, `medium_size_w/h`, `medium_large_size_w/h`,
    `large_size_w/h`; 1536×1536 and 2048×2048 never crop.
  - wp-includes/media.php:image_resize_dimensions decides each size: none when the original is
    smaller than the box (both sides smaller; or the one given side when the other is 0); crop →
    `new = min(dest, orig)` per side, a centred crop of the largest area with that ratio; no crop
    → wp_constrain_dimensions (fit in the box, rounding rule: a side that comes out one pixel
    under the limit is rounded up); none when the result equals the original within 1 px.
  - Sub-size files are made from the original (not from the scaled one), named
    `<full base>-<w>x<h>.<ext>`; JPEG quality 82.
  - HEIC/HEIF are converted to JPEG (wp_get_image_editor_output_format).
- wp-admin/includes/image.php:wp_generate_attachment_metadata: `width`, `height`, `file`
  (relpath), `filesize`, `sizes` (`file`, `width`, `height`, `mime-type`, `filesize` each),
  `image_meta` (13 keys from EXIF/IPTC: aperture, credit, camera, caption, created_timestamp,
  copyright, focal_length, iso, shutter_speed, title, orientation, keywords, alt). Non-images:
  `filesize` (audio/video: plus ID3 data; PDF: preview sizes).

## What the database shows
Sideloading `Test 03 photo.jpg` (1600×1200) for post 39 (`Test 03 post with media`), a second
copy with the same name unattached, and `Test 03 small.png` (400×300):

- wp_posts 40: post_author 1, post_date/gmt now, post_content '', post_title (the given
  title), post_excerpt '', post_status `inherit`, comment_status `open`, ping_status `closed`,
  post_name `test-03-desc`, post_parent 39, guid
  `http://localhost:8080/wp-content/uploads/2026/12/Test-03-photo.jpg`, menu_order 0,
  post_type `attachment`, post_mime_type `image/jpeg`, comment_count 0.
- wp_posts 41 (same name again): file `Test-03-photo-1.jpg`, slug `test-03-photo-1`.
- wp_postmeta per attachment, in this order: `_wp_attached_file` = `2026/12/Test-03-photo.jpg`,
  `_wp_attachment_metadata` =
  `a:6:{s:5:"width";i:1600;s:6:"height";i:1200;s:4:"file";s:25:"2026/12/Test-03-photo.jpg";s:8:"filesize";i:68824;s:5:"sizes";a:5:{s:6:"medium";a:5:{s:4:"file";s:25:"Test-03-photo-300x225.jpg";s:5:"width";i:300;s:6:"height";i:225;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:2888;}s:5:"large";a:5:{…1024x768…}s:9:"thumbnail";a:5:{…150x150…}s:12:"medium_large";a:5:{…768x576…}s:9:"1536x1536";a:5:{…1536x1152…}}s:10:"image_meta";a:13:{s:8:"aperture";s:1:"0";s:6:"credit";s:0:"";s:6:"camera";s:0:"";s:7:"caption";s:0:"";s:17:"created_timestamp";s:1:"0";s:9:"copyright";s:0:"";s:12:"focal_length";s:1:"0";s:3:"iso";s:1:"0";s:13:"shutter_speed";s:1:"0";s:5:"title";s:0:"";s:11:"orientation";s:1:"0";s:8:"keywords";a:0:{}s:3:"alt";s:0:"";}}`
- The 400×300 PNG got only `medium` 300×225 and `thumbnail` 150×150 (`medium_large` 768 and
  `large` 1024 are larger than the original).
- No other table changes. Files: original + one per size in `data/uploads/2026/12/`.

## Anti-patterns
- The 2 MB limit comes from PHP config, invisible in the admin: ours states 20 MB, Vantage's
  per-file limit, in the drop zone.
- Errors appear only after the whole file is sent: ours checks type and size before the
  upload starts (`media_upload_start`), and again on the bytes.

## What Vantage already does
- Browser upload: `presign_put` into `upload_staging.content`, then a confirm action
  (`files.md`); no form engine, progress via `XMLHttpRequest` upload events.
- Desktop upload: `type: file` form field, `put_file`.
- The command run: `cmd` datasource `uploads` (storage.md).
- Atomic writes of the post row and its meta: `atomic: true` on the finishing action.

## Our design

### Helpers, `lib/media.rhai` (pure functions, no `table()`)
- `sanitize_file_name(name)`, `title_from_name(name)` (sanitize_text_field of the base name).
- `mime_for(name)` → `#{ ext, mime }` or `()` from the allowed list (below).
- `unique_file_name(dir, name, existing)` where `existing` = the file names already in that
  folder (from `upload_file` ids starting `<dir>/`); WordPress's two loops as above.
- `resize_dimensions(ow, oh, w, h, crop)` and `constrain_dimensions(ow, oh, mw, mh)`, ports of
  image_resize_dimensions / wp_constrain_dimensions.
- `image_sizes(options)` → the ordered size list from the option rows (`option` table).
- `plan(file_base, ext, ow, oh, orientation, sizes)` → the plan for `media_process_file`
  (storage.md), including `-scaled` (> 2560) and `-rotated` (orientation 2–8, ≤ 2560).
- `metadata(…)` → the map for `_wp_attachment_metadata` in WordPress's key order; written
  with `php_serialize` (`lib/php_serialize.rhai`, chunks.md Q2). Non-images:
  `#{ filesize }` only.
- `upload_dir(post_date_or_now, use_yearmonth)` → `2026/12` or `""`.

### Allowed types (same as WordPress's defaults for an administrator, minus what we can't
check): jpg/jpeg/jpe, png, gif, webp, avif, heic/heif (stored as is, not converted; Q4), ico,
pdf, doc/docx, odt, rtf, txt, csv, xls/xlsx, ods, ppt/pptx, odp, key, numbers, pages, psd,
mp3, m4a, ogg, wav, flac, mp4, m4v, mov, webm, ogv, avi, wmv, 3gp, zip, gz, 7z, rar. SVG and
anything else: refused with WordPress's words "Sorry, you are not allowed to upload this file
type." Limit 20 MB: "This file exceeds the maximum upload size for this site." (WordPress's
words for the same case). Images whose bytes `probe` can't read as the extension's type:
"Sorry, this file type is not permitted for security reasons."

### Actions
- `media_upload_start(name, content_type, size, post_id)` (script, admin API): checks the
  person may upload (administrator or editor until chunk 05, as chunk 01), the type and size
  (refusals above), that `post_id` (when not 0) is an existing post or page; inserts the
  `upload_staging` row (`pending`) and returns `#{ id, put_url, headers }` from `presign_put`
  (`max_size` = `size`).
- `media_upload_finish(id)` (script, `atomic: true`, admin API): the staging row must be the
  caller's and `pending` ("No such upload"); `head` must match `size` ("The upload is 67
  bytes, not 5000"). Then:
  1. `save_to_file` → input path; `media_probe_file(input)` → format, width, height,
     orientation. Mismatch with the extension → `failed` + the security message.
  2. dir = `upload_dir(post's post_date when post_id is a non-page post, else site-local now)`;
     name = `unique_file_name(dir, sanitize_file_name(staging.name), existing)`.
  3. plan (images) → `media_process_file(id, input, dir, plan)`; non-images: plan with `full`
     only (copy).
  4. Insert `post`: post_author = session.user_id, post_date = site-local now,
     post_date_gmt = UTC now (wp::modified_now gives both), post_modified(_gmt) the same,
     post_content '', post_title = title_from_name, post_excerpt '', post_status `inherit`,
     comment_status = option `default_comment_status`, ping_status `closed`, post_password '',
     post_name = unique slug across all types (sanitize_title of the title; `-2`, `-3`…),
     to_ping/pinged/post_content_filtered '', post_parent = post_id, guid =
     `{siteurl}/wp-content/uploads/{relpath}`, menu_order 0, post_type `attachment`,
     post_mime_type, comment_count 0.
  5. Insert `postmeta` `_wp_attached_file` = relpath of the full file (the `-scaled` /
     `-rotated` one when made), then `_wp_attachment_metadata` = serialized metadata.
  6. Set `upload_file.attachment_id` on the rows `media_process_file` wrote; delete the
     staging row's bytes (delete the row; keep nothing).
  Returns `#{ attachment_id, url, title, thumb_url }` for the uploader row.
  Any failure: staging `failed` with the message, nothing else written (atomic); files already
  written to disk by `process` are removed with `media_remove_files` in the error path.
- `media_upload_form` (form, desktop) + `media_upload_desktop` (script): file field, optional
  "Attach to" post picker; `put_file` into a new staging row, then `actions.media_upload_finish`.
- `media_staging_clear` (toolbar on the desktop Media page): deletes `pending` / `failed`
  staging rows older than an hour, one by one.

### Web admin
- Route `/media/new` (Add Media File screen) and the drop zone component `MediaUploader`
  (used there, above the grid, and in the editor dialogs): multiple files, drag and drop, one
  start→PUT→finish chain per file, at most 3 at a time, a progress bar per file, the error in
  the file's row, "Copy URL to clipboard" and "Edit" when done.

## Scenario
`tests/scenarios/media.yaml`: `upload-photo-into-post-month` (with what-ifs
`same-name-twice`, `name-like-a-size`, `small-png`, `big-image-scaled`, `no-imagemagick`,
`pdf-document`, `not-really-an-image`, `size-mismatch`, `not-mine`) and `start-checks`
(`too-big`, `exe-refused`, `bad-post`: "That post doesn't exist."). The probe/process/remove
actions are stubbed; `presign_put` can't run in a test, so `start-checks` covers only the
refusals that come before it. Sign-in and who may upload: access checks with chunk 05; the drop zone: by hand
and Playwright.
