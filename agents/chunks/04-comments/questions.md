# 04 Comments: questions

## Open
- None for the user.
- For the coordinator:
  - chunk 01's `post_trash` / `post_restore` must call `wp::trash_post_comments` /
    `wp::untrash_post_comments` (post-trashed-comments.md); 01's prototype doesn't yet, so
    trashing a post today leaves its comments visible. Applies to posts and pages.
  - `lib/php_serialize.rhai` (chunk 01, Answers Q2) is needed for
    `_wp_trash_meta_comments_status`.
  - FEEDBACK.md candidate (not written by this analyst): a Vantage action body has no
    `request.ip` or User-Agent, so admin replies store empty `comment_author_IP` and
    `comment_agent` where WordPress stores the request's. The public site's comment form
    (chunk 07) needs them more (spam checks, "comments from this IP").
  - Two APIs writing `wp_comments` (admin and site) plus WordPress itself: the `comments`
    entity gets `api: { refresh: 30 }` so new comments and the pending bubble show up without a
    reload. Drop it if the two APIs share a change feed.

## Answered (default taken)
- Q1 (Gravatar, 2026-12-08): /wp-admin/edit-comments.php, Author column. Avatars are initials
  (Answers in chunks.md), no Gravatar. → specced
- Q2 (Delete outside Spam/Trash, 2026-12-08): `comment_delete` on a comment that is neither
  spam nor trash moves it to the Trash, as WordPress's `wp_delete_comment` does; the UI never
  offers it there. → specced
- Q3 (Spam chosen on the Edit Comment screen, 2026-12-08): /wp-admin/comment.php?action=
  editcomment&c=6, Status radios. WordPress writes no trash meta, so "Not Spam" later restores
  it as Pending. Default taken: same rows as WordPress. → specced
- Q4 (Keyboard shortcuts, 2026-12-08): WordPress's moderation hotkeys are off by default and a
  profile option (chunk 05). Default taken: left out for now. → postponed (bring back with
  chunk 05's profile).
- Q5 (Admin reply IP and agent, 2026-12-08): stored empty (Vantage can't read them in an
  action). → specced
- Q6 ("already approved" notices, 2026-12-08): WordPress shows "This comment is already
  approved." when a link approves an approved comment. Default taken: no notice; the action
  counts it as done. → specced
- Q7 (Recount after deleting, 2026-12-08): ours recounts every touched post (same numbers as
  WordPress, which recounts only after deleting an approved comment). → specced

## Implementer decisions
- I1 Shared rules live in `lib/comments.rhai` (`recount`, `guard`, `set_trash_meta`,
  `take_trash_meta`, `moderate`, `parent_check`, `insert` with the duplicate check), so
  chunk 07's comment form calls `cm::insert` too. The seven moderation actions are thin
  wrappers over `cm::moderate`; each returns `#{ done, ids }`.
- I2 `comment` table: `comment_date` / `comment_date_gmt` typed `string` with the `after_load`
  hook `wp::db_date` (as `post`, 01's D2), so scenarios compare text; a `normalise` hook fills
  the NOT NULL text columns on insert. Scenario asserts changed from `.format(...)` to text,
  and one assert with ": " quoted.
- I3 `tests/fixtures/comments.json`: real id column names, text dates, `admin_identity` rows,
  no `user_pass`, the options the actions read.
- I4 Content of replies and edits: stored as written for administrators and editors
  (`wp::filter_content`, 01's I5), not through `html::sanitize` as the note says; the web
  admin shows comment HTML through its own allow-list cleaner (`web/admin/src/lib/sanitize.ts`).
- I5 A bulk action that touches a comment of a trashed post fails whole with WordPress's
  message (the views never list such comments, so only API callers meet it).
- I6 Already-approved / already-pending comments count as done for Approve / Unapprove;
  already spam / trash are skipped (not counted) for Spam / Trash.
- I7 Row-level Undo after Spam / Trash keeps the undo line until the list re-reads (refresh 30 s
  or the next action); bulk Spam / Trash get the notice with Undo.
- I8 Edit Comment's parent change also checks the comment types match ("Invalid parent
  comment." otherwise) and the threading depth (`thread_comments_depth`, default 5).
- I9 Admin replies on a post in `auto-draft` are refused like drafts.
- I10 Desktop: `page/comments.yaml` row entries Approve, Unapprove, Reply…, Quick Edit…,
  Edit…, Spam, Not Spam, Trash, Restore, Delete Permanently; toolbar Recount comments, Empty
  Spam, Empty Trash. `page/posts.yaml` has a per-post "Recount comments".
- I11 FEEDBACK.md: "An action body can't read the caller's IP address or User-Agent"
  (confirmed: not in any action scope; the API only uses the address for rate limits).
- I12 Not verified live: MCP writes are off; every write path is covered by
  `comments.yaml` (32/32 steps).

## Postponed
- Q4 Keyboard shortcuts: with chunk 05 (Profile > Keyboard Shortcuts).

## Test records (in the original)
- post 67 "Test 04: Post with comments" (published, restored from the Trash) with comments
  41 "Test 04 Bob" (pending), 42 "Test 04 Cy Edited" (approved, quick-edited, parent moved to 0
  when 40 was deleted), 43 "Test 04 Pinger" (pingback, approved), 44 "demo" reply to 41
  (admin reply with Approve and Reply). Comment 40 "Test 04 Ann" deleted permanently.
- comment 37 "Test 04: comment on a page" on page 60 "Test 02: Front" (chunk 02's record).
