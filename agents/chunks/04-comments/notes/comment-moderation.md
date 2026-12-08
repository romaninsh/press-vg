# Moderation: Approve, Unapprove, Spam, Not Spam, Trash, Restore, Delete Permanently, Empty, bulk, Undo, comment_count

## What the user sees
On `/wp-admin/edit-comments.php`, hovering a row:

| view | row actions (in this order) |
|---|---|
| All, Mine | Approve **or** Unapprove (the one that applies) \| Reply \| Quick Edit \| Edit \| Spam \| Trash |
| Pending | Approve \| Reply \| Quick Edit \| Edit \| Spam \| Trash |
| Approved | Unapprove \| Reply \| Quick Edit \| Edit \| Spam \| Trash |
| Spam | Not Spam \| Delete Permanently |
| Trash | Spam \| Restore \| Delete Permanently |

In All, approving or unapproving keeps the row and changes its colour; in the other views the
row leaves the list. Spam and Trash replace the row with "Comment by <author> marked as spam.
Undo" / "Comment by <author> moved to the Trash. Undo".

Bulk actions per view:

| view | bulk actions |
|---|---|
| All | Unapprove, Approve, Mark as spam, Move to Trash |
| Pending | Approve, Mark as spam, Move to Trash |
| Approved | Unapprove, Mark as spam, Move to Trash |
| Mine | Move to Trash (only; `get_bulk_actions` lists the others for named views, not `mine`) |
| Spam | Not spam, Delete permanently |
| Trash | Mark as spam, Restore, Delete permanently |

Notices after a bulk action: "%s comment(s) approved.", "%s comment(s) marked as spam. Undo",
"%s comment(s) restored from the spam.", "%s comment(s) moved to the Trash. Undo",
"%s comment(s) restored from the Trash.", "%s comment(s) permanently deleted." (unapprove has
no notice). **Empty Spam** / **Empty Trash** delete every comment of that status submitted
before the page was loaded.

## What the original's code does
- `wp-includes/comment.php:wp_set_comment_status` (`approve` → `'1'`, `hold` → `'0'`, also
  `spam`, `trash`): updates `comment_approved`, then `wp_update_comment_count(post)`.
- `wp_spam_comment`: `wp_set_comment_status(spam)`, then **deletes and re-adds**
  `_wp_trash_meta_status` = the status before (`'1'`, `'0'`, or `'trash'` when spammed from
  the Trash) and `_wp_trash_meta_time` = `time()` (unix seconds) in `wp_commentmeta`.
- `wp_unspam_comment`: status back from `_wp_trash_meta_status` (`'0'` when missing or empty),
  then deletes both meta rows.
- `wp_trash_comment`: the same as spam with `trash` (meta written after the status change);
  `wp_untrash_comment`: back from the meta (`'0'` by default), meta deleted. For `note`
  comments the children are trashed too (notes are excluded from the admin; not rebuilt).
- `wp_delete_comment($id, $force = false)`: when not forced and the comment is not in trash
  or spam, it **trashes** instead. Otherwise: children of the comment get its
  `comment_parent` (moved up a level), all its `wp_commentmeta` rows deleted, the row deleted,
  and `wp_update_comment_count(post)` **only if it was approved**.
- `wp_update_comment_count_now`: `comment_count = COUNT(*) WHERE comment_post_ID = post AND
  comment_approved = '1' AND comment_type != 'note'` (pingbacks and trackbacks count).
  Every status change recounts the post, even when the count can't change.
- `wp-admin/edit-comments.php`: bulk loop with `wp_defer_comment_counting(true)` (recount
  once per post at the end), `delete` uses `wp_delete_comment` (no force; only offered in spam
  and trash), `delete_all` = Empty: `SELECT comment_ID WHERE comment_approved = <status> AND
  <page generated at> > comment_date_gmt`. Messages as above; Undo carries `ids=`.
- `wp-admin/comment.php`: any action on a comment whose post is in the Trash dies with "You
  cannot edit this comment because the associated post is in the Trash. Please restore the
  post first, then try again."; error notices "Invalid comment ID." and "Sorry, you are not
  allowed to edit comments on this post."; approving an approved comment redirects with
  "This comment is already approved." (also "already in the Trash", "already marked as spam").
- Permission: `edit_comment` = `edit_post` on the comment's post; `moderate_comments` for bulk
  actions (administrators and editors).

## What the database shows
Test 04 post 67 with comments 40 Ann (approved), 41 Bob (pending), 42 Cy (approved, reply to
40), 43 pingback (approved); `comment_count = 3`.
- approve 41 → `'1'`, count 5 (a reply was added before: see comment-reply.md); hold 41 → `'0'`,
  count 4.
- spam 40 → `'spam'`, commentmeta `_wp_trash_meta_status = 1`, `_wp_trash_meta_time =
  1796698548`; reply 42 untouched; count 3. unspam 40 → `'1'`, both meta rows gone, count 4.
- trash 41 (pending) → `'trash'`, meta status `0`; untrash → `'0'`, meta gone; count 4.
- trash 40 → meta status `1`, count 3; spam 40 while in Trash → `'spam'`, meta status
  **`trash`**; unspam → back to **`trash`** (not approved).
- delete 40 permanently (from Trash) → row and meta gone; 42's `comment_parent` 40 → 0;
  count stays 3 (40 was not approved).

## Anti-patterns
- Recounting on every status change, one query per comment in a bulk: ours recounts each
  touched post once at the end of the action (as WordPress's deferred counting does).
- A "delete" that silently trashes instead: kept as WordPress does it for a single call, but
  our UI never offers Delete Permanently outside Spam and Trash, so users can't meet it.
- The "already approved" notice for a no-op: ours just leaves the row as it is and counts it
  as done (no confusing redirect); the notice wording is not needed in a SPA.

## What Vantage already does
- `atomic: true` script actions: a bulk action lands whole or not at all.
- Refusal messages via `fail("…")` reach the web client whole.
- Desktop: the `comment` binder page; its `row_actions` list the actions below by key, so every
  action is reachable from the desktop.

## Our design
- **`lib/wp.rhai`** (shared helpers; handles passed in, as the existing helpers do):
  - `recount_comments(comments, posts, post_ids)`: for each post id,
    `comment_count = comments.where("comment_post_ID", id).where("comment_approved", "1")
    .where("comment_type", "!=", "note").count()`, patched on `post`.
  - `set_trash_meta(commentmeta, comment_id, previous_status, when)`: delete both
    `_wp_trash_meta_status` / `_wp_trash_meta_time` rows of the comment, insert them again
    (status first, then time; values as text).
  - `take_trash_meta(commentmeta, comment_id)` → the stored status (`"0"` when missing or
    empty), deleting both rows.
  - `comment_guard(posts, comment)`: fails "You cannot edit this comment because the
    associated post is in the Trash. Please restore the post first, then try again." when the
    post's status is `trash`.
  - `can_moderate()` lives in the bodies as chunk 01's check: desktop, administrator or
    editor, else `fail("Sorry, you are not allowed to edit comments on this post.")`
    (chunk 05 replaces it with the role rules).
- **Actions** (all `kind: script`, `atomic: true`, `params: { ids: string }` comma-separated,
  label as WordPress's, result `#{ done: n, ids: [...] }`), each: parse ids, skip unknown ids,
  `comment_guard`, write, then `recount_comments` once for the touched posts:
  - `comment_approve` "Approve": `comment_approved = '1'`.
  - `comment_unapprove` "Unapprove": `'0'`.
  - `comment_spam` "Spam": previous status → `set_trash_meta`, `'spam'`. Already spam: skipped.
  - `comment_unspam` "Not Spam": only spam rows; status from `take_trash_meta`.
  - `comment_trash` "Trash": previous status → `set_trash_meta`, `'trash'`. Already trash:
    skipped.
  - `comment_restore` "Restore": only trash rows; status from `take_trash_meta`.
  - `comment_delete` "Delete Permanently": a comment not in spam or trash is trashed instead
    (as `wp_delete_comment`); otherwise its replies get its `comment_parent`, its
    `commentmeta` rows are deleted (`wp::delete_rows`), the row is deleted; the touched posts
    are recounted (WordPress recounts only after deleting an approved comment; recounting
    always gives the same number and is simpler).
  - `comment_empty` "Empty Spam / Empty Trash": `params: { status: string, before_gmt:
    string }`; status must be `spam` or `trash` (else `fail("Only Spam or Trash can be
    emptied")`); deletes as `comment_delete` every comment of that status with
    `comment_date_gmt < before_gmt` (the time the list was loaded). Result `#{ done: n }`.
  - `comment_recount` "Recount comments" (`params: { post_ids }`): only the recount, for the
    desktop after a raw edit of `comment` rows.
- **API**: `actions: [..., comment_approve, comment_unapprove, comment_spam, comment_unspam,
  comment_trash, comment_restore, comment_delete, comment_empty]` in `api/admin.yaml`.
- **Web**: row actions and bulk actions call the actions with the selected ids; notices with
  the WordPress wording and counts from `result.done`; "Undo" after spam / trash calls
  `comment_unspam` / `comment_restore` with `result.ids`. The row-level undo line "Comment by
  <author> moved to the Trash. Undo" replaces the row until the list refreshes.
- **Desktop**: the `comment` binder page gets inline row entries (desktop only, not served
  over an API) that call the same actions with the row's id, e.g.
  `{ label: Approve, action: 'actions.comment_approve(#{ ids: `${row.comment_ID}` })' }`, for
  Approve, Unapprove, Spam, Not Spam, Trash, Restore, Delete Permanently, Reply, and a toolbar
  entry "Recount comments" calling `comment_recount`. The actions keep no `table:`, so the web
  calls them by key with ids, as chunk 01's post actions.

## Scenario
`tests/scenarios/comments.yaml`: `moderate` (approve, unapprove, spam, unspam, trash,
restore, delete with a reply moved up, counts after each) with what-ifs `delete-not-in-trash`,
`spam-from-trash`, `empty-spam`, `guard-trashed-post` (in `post-trashed`).
