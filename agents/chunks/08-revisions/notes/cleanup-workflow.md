# Cleanup: old auto-drafts, the Trash after 30 days, and deleting a post for good

## What the user sees
Nothing on a screen. Auto-drafts (an "Add New" that was never saved) disappear after 7 days;
posts, pages and comments left in the Trash disappear 30 days after they were trashed. The
Trash views of chunks 01, 02 and 04 just stop listing them. Deleting a post permanently also
removes its revisions and autosaves.

## What the original's code does
- WP-Cron (`wp-cron.php`, the `cron` option): `wp_scheduled_delete` daily (scheduled in
  `wp-admin/admin.php`) and `wp_scheduled_auto_draft_delete` daily (scheduled in
  `includes/post.php:get_default_post_to_edit`).
- `post.php:wp_delete_auto_drafts`: `SELECT ID FROM wp_posts WHERE post_status = 'auto-draft'
  AND DATE_SUB(NOW(), INTERVAL 7 DAY) > post_date`, then `wp_delete_post($id, true)` each.
  (`post_date` is site local time, `NOW()` the MySQL session's time; WordPress accepts the
  skew.)
- `functions.php:wp_scheduled_delete`: `EMPTY_TRASH_DAYS` (default 30, not set in the
  reference). Posts: postmeta `_wp_trash_meta_time < time() − 30 days` (string compared as a
  number); if the post is gone or no longer `trash` → delete its `_wp_trash_meta_status` and
  `_wp_trash_meta_time`; else `wp_delete_post($id)` (trash → permanent). Comments: the same
  over commentmeta, `comment_approved = 'trash'` → `wp_delete_comment`, else delete the two
  meta rows.
- `post.php:wp_delete_post` (force): `_wp_trash_meta_*` deleted; term relationships deleted
  (counts updated); children of a hierarchical post (pages) re-parented to its parent;
  **revisions** of the post deleted through `wp_delete_post_revision`; attachments re-parented
  to its parent; comments deleted (`wp_delete_comment` force); all postmeta deleted; the row
  deleted. Attachments go through `wp_delete_attachment` (files; chunk 03).
- `comment.php:wp_delete_comment` (force): child comments re-parented to its parent
  (`comment_parent`), commentmeta deleted, the row deleted, and when it was approved the
  post's `comment_count` recounted.

## What the database shows
Current rows: 4 auto-drafts dated 2026-12-08 (`post_date_gmt` `0000-00-00 00:00:00`, so the GMT
date can't be used); post 31 in the Trash with `_wp_trash_meta_status publish`,
`_wp_trash_meta_time 1796697423`. Deleting test posts 43, 56 and 76 with
`wp_delete_post(…, true)` also removed their revisions (44, 45, 55, 77) and all their postmeta
(`_edit_lock`, `_edit_last`, `_pingme`, `_encloseme`).

## Anti-patterns
- Cleanup driven by page visits (WP-Cron runs only when someone loads a page): ours is a
  workflow that runs on its own.
- Chunk 01's prototype `post_delete` leaves revisions behind (orphan rows): chunk 01's spec
  (trash.md, `wp::delete_post`) already fixes it; every permanent delete, ours included, goes
  through that one helper.

## What Vantage already does
- Running an action for each record entering a set, at least once, after restarts:
  `workflow/<name>.yaml` with `source`, `where`, `action`, `run_as`, `poll`; the action's own
  write is the ack (`vantage-actions/references/workflows.md`). On the desktop with a
  `local: true` profile it starts with the project; on the server `vantage-server workflows …`
  or a daily `vantage-server run-workflow <name> --once`.
- Transactions: `atomic: true` on the purge action.

## Our design
- **Deleting a post for good is chunk 01's `wp::delete_post(db, id)`** (01 trash.md: the
  prototype's steps plus unstick, revisions and their postmeta, attachments and children
  re-parented; chunk 02 generalises it to pages, whose children of the same type move to the
  parent). This chunk only checks that it deletes revisions with `wp::delete_revision` (both
  must remove the revision's postmeta) and adds nothing else to it.
- **Deleting a comment for good is chunk 04's `comment_delete`** action (04
  comment-moderation.md: only spam/trash comments are deleted; replies re-parented, commentmeta
  deleted, post recounted).
- **Action `post_purge`** (`action/post_purge.yaml`, `kind: script`, `atomic: true`, label
  "Delete Permanently", params `ids: string`; returns `#{ deleted: int }`): desktop session or
  an administrator; only rows whose `post_status` is `auto-draft` or `trash`, of any type
  except `attachment` and `revision` (others skipped: files are chunk 03's); `wp::delete_post`
  each, then one `wp::recount_terms`. 01's `post_delete` stays limited to posts in the Trash;
  this one is the cleanup's, for any post type.
- **Query table `cleanup_auto_draft`** (read only, datasource `wp`, `id_column: ID`):
  `SELECT ID, post_type, post_date FROM wp_posts WHERE post_status = 'auto-draft' AND
  DATE_SUB(NOW(), INTERVAL 7 DAY) > post_date` (7 from `wp::auto_draft_days()` is a constant in
  SQL here; keep the two in step, said in the file's comment).
- **Query table `cleanup_trash`** (read only, `id_column: id`, string ids): one row per trash
  record due, posts and comments together:
  `id` = `"post:<post_id>"` / `"comment:<comment_id>"`, `kind` (`post`/`comment`), `object_id`,
  `in_trash` (1 when the post's `post_status` / the comment's `comment_approved` is `trash`),
  from `wp_postmeta` / `wp_commentmeta` `meta_key = '_wp_trash_meta_time'` and
  `CAST(meta_value AS UNSIGNED) < UNIX_TIMESTAMP() − 30 * 86400`, left-joined to the post /
  comment (a missing one gives `in_trash 0`).
- **Row action `cleanup_auto_draft_delete`** (`table: cleanup_auto_draft`, `kind: script`):
  `actions.post_purge(#{ ids: `${row.ID}` })`. The row leaves the set because the post is gone.
- **Row action `cleanup_trash_delete`** (`table: cleanup_trash`, `kind: script`): post and
  `in_trash` → `actions.post_purge`; comment and `in_trash` → `actions.comment_delete` (04);
  otherwise
  delete the record's `_wp_trash_meta_status` and `_wp_trash_meta_time` meta rows (atomic block).
  Either way the row leaves the set. A second run on the same record finds nothing to do.
- **Workflows**: `workflow/cleanup_auto_drafts.yaml` (`source: cleanup_auto_draft`,
  `action: cleanup_auto_draft_delete`, `poll: 1h`, `run_as` the service session below) and
  `workflow/cleanup_trash.yaml` (`source: cleanup_trash`, `action: cleanup_trash_delete`,
  `poll: 1h`). `start: auto` (nothing leaves the app).
- **Service session**: `run_as: { user_id: 1, user_login: "system", display_name: "System",
  role: "administrator" }` (the session fields of `application.yaml`; user 1 is the install's
  first administrator, as WP-Cron runs with full rights). The implementer confirms which
  `run_as` form the server accepts for this session setup and records it in the workflow
  file's comment.
- Deployment phase (later, not this chunk): a daily cron `vantage-server run-workflow
  cleanup_trash --once` and `cleanup_auto_drafts --once` is enough.

## How it is checked
- Scenario `tests/scenarios/08-cleanup.yaml`: `purge` (revisions, meta, comments, terms,
  children), `auto-drafts` (the workflow drains the set; a 6-day-old auto-draft stays),
  `trash` (a 31-day trash post and comment deleted, a restored one only loses its meta).
  The query tables are filled by the fixture and emptied through `db.ensures` callbacks (memory
  doesn't recompute SQL query tables).
- Live: create an auto-draft in the reference, wait for nothing: check the query table on the
  desktop with `run_data_script` after moving a test row's date (only through WordPress:
  `wp_update_post` on a Test 08 record).
