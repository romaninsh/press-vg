# Attachment details (modal) and Edit Media (screen)

## What the user sees
- **Details modal** (grid click, `upload.php?item=40`): title "Attachment details", arrows for
  previous/next item, close. Left: the image (large size) or a file icon / audio or video
  player. Right: "Uploaded on: December 8, 2026", "Uploaded by: demo", "Uploaded to: Test 03
  post with media" (link), "File name: Test-03-photo.jpg", "File type: image/jpeg", "File size:
  67 KB", "Dimensions: 1600 by 1200 pixels"; fields "Alternative Text" (with the help link
  "Learn how to describe the purpose of the image. Leave empty if the image is purely
  decorative."), "Title", "Caption", "Description", "File URL:" (read-only) with "Copy URL to
  clipboard"; links "View media file" | "Edit more details" | "Download file" | "Delete
  permanently". Each field saves when it loses focus (a spinner, then "Saved.").
- **Edit Media** (`post.php?post=40&action=edit`): "Edit Media", "Add Media File" button; the
  title field; "Permalink: …?attachment_id=40" (with attachment pages off, it opens the file);
  the image and "Edit Image" (out of scope); "Alternative Text", "Image Caption",
  "Description" (a small text editor). Right: the Save box with "Uploaded on: Dec 8, 2026 at
  02:53", "Uploaded by: demo", "Uploaded to: Test 03 post with media", "File URL:" + "Copy URL
  to clipboard", "Download file", "File name:", "File type: JPG", "File size: 67 KB",
  "Dimensions: 1600 by 1200 pixels", "Delete permanently", button "Update". Boxes below:
  Discussion (Allow comments, Allow trackbacks and pingbacks), Comments (empty: "No comments
  yet."), Slug, Author (a user dropdown). Notice after saving: "Media file updated."

## What the original's code does
- wp-admin/includes/ajax-actions.php:wp_ajax_save_attachment (modal): needs edit_post; may
  change `parent`, `title` → post_title, `caption` → post_excerpt, `description` →
  post_content, `alt` → `_wp_attachment_image_alt` (only when changed; `wp_strip_all_tags`),
  then wp_update_post (post_modified/post_modified_gmt = now; slug kept).
- wp-admin/includes/post.php:edit_post (screen): the same fields plus post_name (slug,
  unique across all types), post_author, comment_status, ping_status; alt from
  `_wp_attachment_image_alt` textarea.
- File size: `filesize` from the metadata, else the file on disk; `size_format` (KB with no
  decimals under 1 MB, "1.2 MB" above). "File type" on the screen is the upper-cased
  extension, in the modal the mime type.

## What the database shows
Editing alt on 40 wrote `_wp_attachment_image_alt` = `Test 03 alt` (a new meta row, inserted
after the metadata row). Title/caption/description edits change only those wp_posts columns
plus post_modified(_gmt).

## Anti-patterns
- Save-on-blur with no clear "saved" state in the modal: ours keeps save-on-blur (users know
  it) and shows "Saved." next to the field, as WordPress does; errors stay next to the field.

## What Vantage already does
- The form fields and refusal messages: the action's `fail()` text arrives whole.
- Live update of the grid/list after a save: the `media` entity follows the row.

## Our design
- `table/admin_media` serves the modal (same row as the grid); the Edit screen reads the
  same entity plus the attachment's comments (chunk 04's comment entity filtered by post).
- Action `media_update(id, title?, caption?, description?, alt?, post_name?, post_author?,
  comment_status?, ping_status?)` (script, admin API): the row must be an attachment;
  changed fields only; alt: tags stripped (`html::text`), stored trimmed, row inserted when
  missing, updated when present, deleted never (empty alt stays as `""`, as WordPress does);
  post_name through the unique-slug helper (chunk 01's, extended to "all types" for
  attachments); post_modified(_gmt) via `wp::modified_now`. Returns the updated values.
- Web admin: `AttachmentDetails` modal component (used by the grid and by the editor
  dialogs), route `/media/:id/edit` for Edit Media.
- Desktop: "Edit details" row action on the Media page opens `media_update` as a form.

## How it is checked
`tests/scenarios/media.yaml#edit-details` (fields written, alt stripped, slug unique,
modified dates). Layout: mockup-free, compared side by side with the original.
