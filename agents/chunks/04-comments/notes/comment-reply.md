# Reply from the admin (and Approve and Reply), Add Comment in the editor's Comments box

## What the user sees
Row action "Reply" opens an inline form under the row: heading "Reply to Comment", a text
area (with the quicktags toolbar: b, i, link, b-quote, del, ins, img, ul, ol, li, code,
close tags), buttons "Reply" and "Cancel". On a pending comment the button reads **"Approve and
Reply"**: the parent is approved and the reply added. The new reply appears in the list right
under the row, the counts and the menu bubble update.

Errors in the form: "Please type your comment text.", "You cannot reply to a comment on a draft
post.", "Duplicate comment detected; it looks as though you’ve already said that!".

In the classic editor of a post or page, the **Comments** box lists that post's comments (same
row actions) with an "Add Comment" button that opens the same form ("Add Comment", button
"Add Comment") for a top-level comment.

## What the original's code does
- `wp-admin/includes/ajax-actions.php:wp_ajax_replyto_comment`:
  - post must exist and be editable; a post in `draft`, `pending` or `trash` →
    "You cannot reply to a comment on a draft post."
  - author fields from the signed-in user: `comment_author = display_name`,
    `comment_author_email = user_email`, `comment_author_url = user_url`, `user_id = ID`.
  - `comment_content` trimmed; empty → "Please type your comment text.". Content filtered with
    `wp_filter_post_kses` for users with `unfiltered_html` and the right nonce, else
    `wp_filter_kses` (the admin may keep post-level HTML).
  - `comment_type = 'comment'`, `comment_parent` = the replied comment.
  - `approve_parent = 1` and the parent is `'0'` on the same post → `wp_set_comment_status(
    parent, approve)` (recounts).
  - `wp_new_comment`.
- `wp-includes/comment.php:wp_new_comment`: `comment_author_IP` = the request's address
  (characters other than hex digits, `:`, `.`, `,`, space removed), `comment_agent` = the
  User-Agent cut to 254; `comment_parent` kept only when the parent is approved or pending,
  else 0; `comment_date` = site time now, `comment_date_gmt` = UTC now; type `comment`.
- `wp_allow_comment`: **duplicate check** (same post, same parent, same author name, same
  email when given, same content, not in trash) → 409 "Duplicate comment detected; it looks as
  though you’ve already said that!"; flood check (moderators exempt);
  `wp_check_comment_data`: a user who is the post's author or can `moderate_comments` gets
  `comment_approved = 1`; the field length limits (author 245, email 100, URL 200, content
  65525 bytes) with "Your comment is too long." etc.
- `wp_insert_comment`: inserts; when approved, `wp_update_comment_count(post)`.
  No commentmeta is written for an admin reply.

## What the database shows
Reply by `demo` to pending comment 41 on post 67 with "Approve and Reply":
new `wp_comments` row 44: `comment_post_ID 67`, `comment_parent 41`, `user_id 1`,
`comment_author demo`, `comment_author_email demo@example.com`, `comment_author_url
http://localhost:8080`, `comment_author_IP 192.168.160.1`, `comment_agent Test04-Agent/1.0`,
`comment_type comment`, `comment_approved 1`, `comment_date` = `comment_date_gmt` (gmt_offset
0); comment 41 `'0'` → `'1'`; post 67 `comment_count` 3 → 5. No `wp_commentmeta` rows.

## Anti-patterns
- None. (The quicktags toolbar is replaced by the copy's plain text area with the same basic
  buttons only if chunk 01's editor offers a shared toolbar; otherwise a plain text area.)

## What Vantage already does
- Who is signed in: `session.user_id`, `session.display_name` in the action body; nothing to
  build.
- HTML cleaning: `html::sanitize(text)` in Rhai (default allow-list).
- The insert with an `auto` id through `table("comment").insert(...)`.

## Our design
- **Action `comment_reply`** (`kind: script`, `atomic: true`, label "Reply"), params
  `post_id: int`, `parent_id: int` (0 for "Add Comment"), `content: string`,
  `approve_parent: bool`. Body:
  1. moderator check (as comment-moderation.md); post must exist, else
     `fail("Invalid post ID.")`; status `draft`, `pending` or `trash` →
     `fail("You cannot reply to a comment on a draft post.")`.
  2. `content` trimmed; empty → `fail("Please type your comment text.")`; cleaned with
     `html::sanitize` (the post-level allow-list; administrators and editors have
     `unfiltered_html` in WordPress, so their HTML is kept as far as the sanitizer allows).
  3. author from `table("user").get(session.user_id)`: `display_name`, `user_email`,
     `user_url`; desktop session → user 1.
  4. parent: kept only if it exists on the same post with status `'0'` or `'1'`, else 0.
     With `approve_parent` and the parent `'0'` → set `'1'` (no trash meta involved).
  5. duplicate check on `comment` (same post, parent, author, email, content, status not
     `trash`) → `fail("Duplicate comment detected; it looks as though you’ve already said
     that!")`.
  6. insert: `comment_approved '1'`, `comment_type 'comment'`, `user_id`, dates
     `wp::now_local(options)` / UTC now as `YYYY-MM-DD HH:MM:SS`, `comment_author_IP ''`,
     `comment_agent ''`, `comment_karma 0`.
  7. `wp::recount_comments` for the post. Result `#{ comment_id, parent_approved: bool }`.
- `comment_author_IP` and `comment_agent` stay empty: a Vantage action body has no
  `request.ip` or User-Agent (only log scripts see them). Recorded in questions.md as a
  FEEDBACK.md candidate; harmless for the admin's own replies.
- **`lib/wp.rhai` `now_local(options)`**: site time now, the `post_modified` half of
  `modified_now`, shared by comments and posts.
- **Web**: the inline reply row of the list-table component (`ReplyRow`), button "Reply" or
  "Approve and Reply" by the row's status, calls `comment_reply`; on success the new row is
  shown under its parent. The editor's **Comments box** (post and page editors) lists
  `comments` where `comment_post_ID = id` with the same row component and "Add Comment"
  (`parent_id: 0`).

## Scenario
`tests/scenarios/comments.yaml`: `reply` ("Approve and Reply" on a pending comment) with
what-ifs `reply-on-draft`, `reply-empty`, `reply-duplicate`, `reply-to-spam` (parent dropped).
