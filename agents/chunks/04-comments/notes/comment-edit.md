# Quick Edit and the Edit Comment screen

## What the user sees
**Quick Edit** (row action) opens the inline form "Edit Comment": the comment text area, Name,
Email, URL, buttons "Update Comment" and "Cancel". Status and date are not on it.

**Edit** opens `/wp-admin/comment.php?action=editcomment&c=<id>`, heading "Edit Comment":
- box **Author** ("Comment Author"): Name, Email, URL;
- **Comment**: the editor with quicktags;
- box **Save**: "Status: Pending" with radios Approved (`1`) / Pending (`0`) / Spam (`spam`);
  "Submitted on: Dec 8, 2026 at 02:37" with "Edit" opening Month (01-Jan…12-Dec), Day, Year,
  Hour, Minute and OK / Cancel; "In response to: <post title>" (a link to the post);
  "In reply to: <parent author>" or "None", with "Edit" opening **Parent comment**: "None
  (top-level comment)" and the post's comments as "Author: excerpt (50 chars)…" (approved ones
  only when the edited comment is approved, approved and pending otherwise; the comment itself
  and its replies not offered; deeper than the threading depth not offered; newest 100);
  "Move to Trash" link; "Update" button.
- After Update: back to the list (`referredby`, or `edit-comments.php?p=<post>`), anchored to
  the comment.
- A comment in the Trash can't be opened: "This comment is in the Trash. Please move it out of
  the Trash if you want to edit it."; on a trashed post: "You cannot edit this comment because
  the associated post is in the Trash. Please restore the post first, then try again."

## What the original's code does
- `wp-admin/includes/ajax-actions.php:wp_ajax_edit_comment`: empty content → "Please type your
  comment text."; then `edit_comment()`.
- `wp-admin/includes/comment.php:edit_comment` (7.1): maps `newcomment_author*`,
  `comment_status → comment_approved`, `content → comment_content`; type can't change ("The
  comment type cannot be changed."); post may change through `_wp_check_comment_target_post`
  (not offered on the screen); **parent change** only with `thread_comments` on, refused with
  "The comment parent cannot be changed because threaded comments are disabled.",
  "A comment cannot be a reply to itself.", "Invalid parent comment." (parent missing, on
  another post, of another type, spam/trash, or not approved while the comment is approved),
  "A comment cannot be a reply to one of its own replies.", "The comment cannot be moved there
  because it or its replies would exceed the maximum threading depth."; date from the
  Month/Day/Year/Hour/Minute fields when they changed (`jj` capped at 31, hours over 23 wrap).
- `wp-includes/comment.php:wp_update_comment`: merges with the stored row; content through
  kses unless the comment's own user has `unfiltered_html`; `comment_date_gmt =
  get_gmt_from_date(comment_date)`; `comment_approved` from `hold`/`approve`/`0`/`1`/`spam`
  (a status change here writes **no** trash meta); updates the columns, then
  `wp_update_comment_count(post)`.
- `wp-admin/comment.php` `editedcomment`: redirect as above.

## What the database shows
Quick edit of comment 42: `comment_content`, `comment_author`, `comment_author_email`,
`comment_author_url` changed; `comment_date` and `comment_date_gmt` unchanged; no meta.

## Anti-patterns
- A spam status set from the Edit screen leaves no `_wp_trash_meta_status`, so "Not Spam" later
  restores it as Pending: kept (rows as WordPress writes them); the radio is labelled the same.
- `wp_die` pages for refusals: ours shows the same message as a notice on the form.

## What Vantage already does
- Form state, validation messages from `fail()`, navigation back to the list.
- `html::sanitize` for the content.

## Our design
- **Action `comment_quick_edit`** (`kind: script`, `atomic: true`, label "Quick Edit"):
  params `id: int`, `content`, `author`, `email`, `url`. Moderator check;
  `wp::comment_guard`; content `''` → `fail("Please type your comment text.")`; patch
  `comment_content` (`html::sanitize`), `comment_author`, `comment_author_email`,
  `comment_author_url`; recount the post. Result `#{ id }`.
- **Action `comment_save`** (`kind: script`, `atomic: true`, label "Update"): params `id`,
  `author`, `email`, `url`, `content`, `status` (`1` | `0` | `spam`), `comment_date`
  (`YYYY-MM-DD HH:MM:SS` site time, optional), `comment_parent` (int, optional). Rules:
  moderator check; `comment_guard`; stored status `trash` → `fail("This comment is in the
  Trash. Please move it out of the Trash if you want to edit it.")`; empty content →
  `fail("Please type your comment text.")`; status not one of the three →
  `fail("Invalid comment status.")`; parent change → the checks and messages of
  `edit_comment` above (reads `thread_comments` and `thread_comments_depth` options);
  `comment_date_gmt` = `comment_date` minus `gmt_offset` hours (`wp::gmt_from_local`, same
  `timezone_string` limit as `modified_now`); patch; recount. No trash meta on a status change.
- **`lib/wp.rhai`** `comment_parent_check(comments, options, comment, new_parent, new_status)`
  with the five messages, and `gmt_from_local(options, text)`.
- **Web**: inline quick-edit row (`QuickEditCommentRow`) on the list; screen
  `/comments/:id/edit` (`web/admin/src/pages/CommentEdit.tsx`) with the boxes above; the parent
  dropdown reads `comments` where `comment_post_ID = post` and status per the rule, newest 100,
  leaving out the comment and its replies (computed from `comment_parent` in the client, for
  display; the action re-checks). "Move to Trash" calls `comment_trash` and returns to the
  list.

## Scenario
`tests/scenarios/comments.yaml`: `edit` (quick edit; full save with status, date and parent)
with what-ifs `quick-edit-empty`, `parent-self`, `parent-own-reply`, `parent-not-approved`,
`edit-trashed-comment`.
