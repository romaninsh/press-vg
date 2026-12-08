# Delete permanently (one, bulk)

## What the user sees
Row action "Delete Permanently", the list's bulk action "Delete permanently", the grid's
Bulk select > "Delete permanently", the modal's and the edit screen's "Delete permanently".
Each asks first (browser confirm): "You are about to permanently delete this item from your
site. This action cannot be undone. 'Cancel' to stop, 'OK' to delete." (bulk: "…these items…").
Afterwards the list says "Media file permanently deleted." / "N media files permanently
deleted." There is no trash for media (MEDIA_TRASH is off by default).

## What the original's code does
wp-includes/post.php:wp_delete_attachment($id, force):
1. deletes `_wp_trash_meta_status`, `_wp_trash_meta_time`;
2. term relationships of the attachment (none in practice);
3. `_thumbnail_id` meta **on every post** whose value is this id
   (`delete_metadata('post', null, '_thumbnail_id', $id, true)`): posts lose their featured
   image;
4. the attachment's comments, each with wp_delete_comment (and their commentmeta);
5. all its postmeta;
6. the wp_posts row;
7. wp_delete_attachment_files: the original, every size, `original_image`, backup sizes;
   a file another attachment also points at (`_wp_attached_file` equal) is kept.
Capability: delete_post on each item.

## What the database shows
(Read from the code and confirmed by the rows of attachment 40: `_wp_attached_file`,
`_wp_attachment_metadata`, `_wp_attachment_image_alt` on 40; `_thumbnail_id` = 40 on post 39.)
After deleting 40: those three meta rows, post 39's `_thumbnail_id` row and the wp_posts row
are gone; the six files are gone from `data/uploads/2026/12`.

## Anti-patterns
- A browser `confirm()` dialog: ours uses the app's own confirmation dialog, same words.

## What Vantage already does
- `atomic: true` for the row deletes; chunk 01's `wp::delete_rows` (MySQL takes no
  `delete_all`, FEEDBACK.md).

## Our design
Action `media_delete(ids)` (script, `atomic: true`, admin API; desktop row action):
- for each id that is an attachment: collect its files (from `_wp_attached_file` and the
  metadata's sizes and `original_image`; skip files another attachment's `_wp_attached_file`
  names), delete its comments and their commentmeta, its postmeta, `postmeta` rows with
  `meta_key = '_thumbnail_id' AND meta_value = id`, its term relationships (recount, as
  chunk 01), the post row; then the `upload_file` rows with those ids or with
  `attachment_id = id`;
- after the rows: `media_remove_files(files)` (cmd, storage.md). A failure there doesn't undo
  the rows (the files are only WordPress's copy); it is logged and the result says
  `files_left`.
- Returns `#{ deleted, files_left }`. Ids that are not attachments are skipped.
- The web admin shows the confirmation and the "N media files permanently deleted." notice.

## Scenario
`tests/scenarios/media.yaml#delete-used-image`: deleting an image that is post 39's featured
image removes the post's `_thumbnail_id`, the attachment's meta and comments and its
`upload_file` rows, and asks `media_remove_files` for exactly the six files.
