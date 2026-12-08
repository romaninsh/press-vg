# Media Library: grid and list modes, filters, search, attach/detach, desktop page

## What the user sees
`/wp-admin/upload.php`. Heading "Media Library" with the button "Add Media File". A toolbar:
two mode icons (List view, Grid view; the choice is remembered per user), "Filter by type"
(All media items, Images, Audio, Video, Documents, Spreadsheets, Archives, Unattached, Mine;
a type group appears only when such files exist), "Filter by date" (All dates, then each month
with attachments, newest first, "December 2026"), a search box "Search Media".

- **Grid**: square thumbnails (images: the `medium` or `thumbnail` file, centred and cropped
  to the square by CSS; other files: a type icon and the file name). "Bulk select" turns
  clicks into selection, shows "Delete permanently" (disabled until something is selected)
  and "Cancel". Under the grid: "Showing 40 of 123 media items" and "Load more" (40 per
  load). Empty: "No media items found." Clicking an item opens the details modal
  (details-edit.md); the URL becomes `upload.php?item=40`.
- **List**: columns checkbox, File (thumbnail 60px, title as link to Edit, "File name:
  Test-03-photo.jpg"), Author, Uploaded to (the post title as link, below it "Detach"; or
  "(Unattached)" and "Attach"), Comments (bubble, only when the attachment has comments),
  Date ("25 seconds ago", "4 days ago" within a day… then `Y/m/d`). Row actions: Edit | Delete
  Permanently | View | Copy URL ("Copied!") | Download file. Sorting by File, Author, Uploaded
  to, Date (default Date descending). Bulk action "Delete permanently". "3 items" and paging
  arrows. Screen Options: show/hide Author, Uploaded to, Comments, Date; "Number of items per
  page" (default 20).
- **Attach**: a modal "Attach to existing content" with a search box and a list of posts and
  pages (title, type, date, status); Select attaches. **Detach** sets "(Unattached)".

## What the original's code does
- wp-admin/upload.php + wp-admin/includes/class-wp-media-list-table.php (list),
  wp-admin/includes/ajax-actions.php:wp_ajax_query_attachments (grid, 40 per page, post_status
  `inherit` plus `private` for those who can read private posts).
- wp-admin/includes/post.php:wp_edit_attachments_query: `post_mime_type` filter per group
  (wp-includes/post.php:wp_get_mime_types / wp_get_ext_types: image, audio, video, document,
  spreadsheet, interactive, text, archive, code), `detached` = post_parent 0, `mine` = author
  me, `m` = YYYYMM.
- Search: wp-includes/class-wp-query.php search over title, excerpt (caption), content
  (description), plus the file name (`_wp_attached_file`, added by
  wp-includes/post.php:_filter_query_attachment_filenames for media searches).
- Attach: upload.php `action=attach` → post_parent; detach → 0 (both need edit_post on the
  attachment). wp_ajax_find_posts lists posts and pages (not attachments), 50 at most.
- The months list: wp-admin/includes/class-wp-list-table.php:months_dropdown over
  `post_type = 'attachment'`.

## What the database shows
Reading only. Attach/detach change `wp_posts.post_parent` of the attachment and nothing else
(no post_modified change; WordPress's attach uses a direct UPDATE).

## Anti-patterns
- Two separate implementations (grid in Backbone over admin-ajax, list in PHP) with slightly
  different rules (the grid's 40-item pages, the list's 20): ours is one entity and one query
  table; the two modes are two views of it. The page sizes stay as WordPress's.
- Copy URL hides the URL in a read-only field: ours copies and shows "Copied!" the same way.

## What Vantage already does
- Filtering, sorting, paging, counts: the `media` entity over `admin_media`, server-side
  (`window()` with totals); "Load more" is a growing window.
- Per-user mode and per-page: chunk 01's Screen Options mechanism (`wp_usermeta`):
  `upload_per_page` and `wp_media_library_mode` (user setting), as WordPress stores them.
- The desktop: a binder page over `post` narrowed to attachments, nothing custom.

## Our design
- `table/admin_media.yaml` (mysql query table, read-only), one row per `wp_posts` row with
  `post_type = 'attachment'` and `post_status = 'inherit'` (and `private`), columns:
  `ID`, `post_title`, `post_excerpt` (caption), `post_content` (description), `post_name`,
  `post_author`, `author_name`, `post_date` (text, site time), `month` (`YYYYMM`),
  `post_mime_type`, `mime_group` (`image`, `audio`, `video`, `document`, `spreadsheet`,
  `archive`, `other`, from the mime type in SQL), `post_parent`, `parent_title`,
  `parent_type`, `comment_count`, `file` (`_wp_attached_file`), `alt`
  (`_wp_attachment_image_alt`), `width`, `height`, `filesize`, `thumb_file` (relpath of the
  `medium` file, else `thumbnail`, else the full file), `haystack` (title, caption,
  description, file name). The metadata fields come from `_wp_attachment_metadata` with
  `REGEXP_REPLACE` captures (`s:5:"width";i:(\d+);` at the top level; the medium/thumbnail
  `file` inside `sizes`), or a `lazy:` column using `php_serialize::unserialize` if the regex
  proves fragile; the implementer picks and covers it with a read check.
- `table/admin_media_month.yaml`: `month`, `label` ("December 2026"), `items`; like
  `admin_post_month`.
- `api/admin.yaml` entities: `media` (observe `admin_media`, deny writes, `columns` as above
  minus `haystack`, `filter: [post_mime_type, mime_group, post_parent, post_author, month,
  haystack]`, `sortable: [post_title, author_name, parent_title, post_date]`,
  `default_sort: -post_date`), `media_months`, and `attach_targets` (observe
  `admin_attach_target`: posts and pages not in trash/auto-draft, `ID`, `post_title`,
  `post_type`, `post_status`, `post_date`, filter `haystack`, `post_type`).
- Actions: `media_attach(ids, post_id)` and `media_detach(ids)` (script, admin API): patch
  `post_parent` only. Refuse a `post_id` that is not a post or page, or is in the trash
  ("That post doesn't exist.").
- Web admin routes: `/media` (`?mode=grid|list`, `?attachment-filter=`, `?m=`, `?s=`,
  `?item=`), components `MediaGrid`, `MediaListTable` (chunk 01's list table component),
  `AttachDialog`.
- Desktop: page "Media" (binder over `post` where `post_type = 'attachment'`, columns title,
  file, mime, parent, author, date) with row actions Edit details (`media_update` form),
  Attach, Detach, Delete permanently, toolbar Upload (`media_upload_desktop`) and Clear
  failed uploads (`media_staging_clear`); a plain page over `upload_file` (id, attachment,
  size name, type, bytes) to review the stored files.

## How it is checked
Reads and filters: `run_data_script` on `admin_media` with each filter, compared with the
counts WordPress's list shows. Attach/detach: `media.yaml#attach-detach`.
