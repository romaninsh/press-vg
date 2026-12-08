# 03 Media library: features

Studied 2026-12-08 on WordPress 7.1.5 (`refs/wordpress`), the running original at
http://localhost:8080 and the `wordpress` MySQL database. Notes in `notes/`, scenarios in
`tests/scenarios/media.yaml` (fixture `tests/fixtures/media.json`).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Where files live, how they are served and resized (the Vantage answer) | every image | wp-includes/functions.php:wp_upload_dir | data/uploads/YYYY/MM, `upload_file` (ours) | done | | storage.md, Q1, FEEDBACK text F1 |
| Upload one or many files, drag and drop (Add Media File screen and the grid's uploader) | /wp-admin/media-new.php, upload.php "Add Media File" | wp-admin/includes/media.php:media_handle_upload, wp-admin/includes/file.php:_wp_handle_upload | wp_posts (attachment), wp_postmeta | done | media.yaml#upload-photo-into-post-month | upload.md |
| Upload from the desktop (file field) | desktop Media page | (ours) | same | done | | upload.md |
| File name cleaning and uniqueness (`sanitize_file_name`, `wp_unique_filename`) | (none) | wp-includes/formatting.php:sanitize_file_name, wp-includes/functions.php:wp_unique_filename, _wp_check_existing_file_names | file name, `_wp_attached_file` | done | media.yaml#same-name-twice, #name-like-a-size | upload.md |
| Upload folder by date (the post's month when uploading from a post, else now; `uploads_use_yearmonth_folders`) | (none) | media.php:media_handle_upload ($time) | `_wp_attached_file` | done | media.yaml#upload-photo-into-post-month | upload.md |
| Attachment row (title from the file name, unique slug across all types, guid, mime, inherit, parent) | (none) | post.php:wp_insert_attachment, wp_unique_post_slug | wp_posts | done | media.yaml#upload-photo-into-post-month | upload.md |
| Image sizes from options (thumbnail crop, medium, medium_large, large, 1536x1536, 2048x2048) | (none) | wp-admin/includes/image.php:wp_create_image_subsizes, wp-includes/media.php:image_resize_dimensions, wp_constrain_dimensions | files, `_wp_attachment_metadata.sizes` | done | media.yaml#upload-photo-into-post-month, #small-png | upload.md |
| Big images scaled to 2560 (`-scaled`, `original_image`) | (none) | image.php:wp_create_image_subsizes ($threshold) | `_wp_attached_file`, metadata | done | media.yaml#big-image-scaled | upload.md |
| `_wp_attachment_metadata` serialized exactly as WordPress (width, height, file, filesize, sizes, image_meta) | (none) | image.php:wp_generate_attachment_metadata | wp_postmeta | done | media.yaml#upload-photo-into-post-month | upload.md |
| EXIF/IPTC title, caption, alt, camera data into the attachment | (none) | image.php:wp_read_image_metadata | wp_posts, image_meta | partly | | upload.md: image_meta written with WordPress's empty defaults; EXIF orientation applied (I6) |
| HEIC converted to JPEG, PDF preview images, audio/video ID3 data | (none) | media.php:wp_get_image_editor_output_format, image.php (pdf), media.php:wp_read_audio_metadata | metadata | partly | | upload.md: accepted as plain files, no previews or ID3; AVIF/HEIC/ICO get no sizes (I6) |
| Allowed file types and the size limit | upload errors | functions.php:get_allowed_mime_types, wp_check_filetype_and_ext | | done | media.yaml#start-checks, #not-really-an-image | upload.md |
| Library, grid mode (thumbnails, Load more, item count) | /wp-admin/upload.php?mode=grid | media-views JS, ajax-actions.php:wp_ajax_query_attachments | wp_posts, wp_postmeta | done | | library.md |
| Library, list mode (File, Author, Uploaded to, Comments, Date; sort; paging; Screen Options) | /wp-admin/upload.php?mode=list | class-wp-media-list-table.php | | done | | library.md |
| Filter by type (All, Images, Audio, Video, Documents, Spreadsheets, Archives, Unattached, Mine) and by month | upload.php filters | wp-admin/includes/post.php:wp_edit_attachments_query, wp_get_mime_types groups | | done | | library.md |
| Search media (title, caption, description, file name) | upload.php search | wp-includes/class-wp-query.php + _filter_query_attachment_filenames | | done | | library.md |
| Bulk select and Delete permanently | grid "Bulk select", list bulk action | upload.php (delete), post.php:wp_delete_attachment | | done | media.yaml#delete-used-image | delete.md |
| Attachment details modal (preview, file info, Alt/Title/Caption/Description, File URL + Copy, prev/next, View, Edit more details, Download, Delete) | upload.php?item=40 | ajax-actions.php:wp_ajax_save_attachment | | done | media.yaml#edit-details | details-edit.md |
| Edit Media screen (title, alt, caption, description, Save box with file facts, Discussion, Slug, Author) | /wp-admin/post.php?post=40&action=edit | post.php:edit_post | | done | media.yaml#edit-details | details-edit.md |
| Attach to a post / Detach (list mode, Uploaded to column) | upload.php "Attach", "Detach" | ajax-actions.php:wp_ajax_find_posts, upload.php (attach/detach) | post_parent | done | media.yaml#attach-detach | library.md |
| Delete permanently (rows, files, `_thumbnail_id` on posts, comments) | row action, modal, edit screen | post.php:wp_delete_attachment, wp_delete_attachment_files | | done | media.yaml#delete-used-image | delete.md |
| Insert Media dialog in the editor (library + upload tabs, display settings: alignment, link to, size; caption shortcode) | editor "Add Media" | media.php:get_image_send_to_editor, image_add_caption, ajax-actions.php:wp_ajax_send_attachment_to_editor | post_parent of unattached | done | media.yaml#insert-attaches | editor-dialogs.md |
| Create Gallery from the Insert Media dialog (`[gallery ids=…]`, columns, link, size) | editor "Add Media" > Create gallery | media-views JS, media.php:gallery_shortcode | | done | | editor-dialogs.md |
| Featured image box and Set Featured Image dialog (set, replace, remove) | editor meta box | post.php:set_post_thumbnail, delete_post_thumbnail | `_thumbnail_id` | done | media.yaml#featured-image | editor-dialogs.md |
| Image editing (crop, rotate, flip, scale, restore) | Edit Image button | image-edit.php | `_wp_attachment_backup_sizes` | won't | | Q6 answer: no image editing |
| Media trash (MEDIA_TRASH) | hidden by default | upload.php | | won't | | WordPress hides it by default; not offered |
| Attachment pages (`?attachment_id=`) | front end | option `wp_attachment_pages_enabled` (0) | | specced | | chunk 07 redirects to the file, as WordPress does with the option off |
| Desktop admin page for attachments and upload files | desktop | (ours) | | done | | library.md |

Implementer, 2026-12-08: built on `datasource/uploads` (cmd, `run_in: magick`), `upload_file` /
`upload_staging` in data/local.sqlite, the public route `/wp-content/uploads/<path with ~>`
(`upload_file_served`), `table/admin_media`, `admin_media_month`, `admin_attach_target`,
`lib/media.rhai` and the `media_*` / `post_*_thumbnail` / `settings_site_icon_save` actions;
web `/media` (grid, list), `/media/new`, `/media/:id/edit`, the editor's Add Media and Featured
image, Site Icon in General Settings, `/gallery#media-*`. `media.yaml` 31/31. Attachment pages stay
with chunk 07 (`specced`). Decisions I1-I16 in questions.md.
