# Edit lock (`_edit_lock`), take over, lock in lists

## What the user sees
- Opening a post in the editor marks it as being edited by you. While the editor stays open the
  mark is refreshed.
- If someone else has it open (mark younger than 150 s), a modal over the editor:
  `<avatar 64> Maria Lopez is currently editing this post. Do you want to take over?` and the
  buttons **Go back** (to the list: "All Posts" / "All Pages"), **Preview**, **Take over**
  (primary). Take over gives you the lock; Maria's screen then shows a modal
  "demo has taken over and is currently editing." with "Saving revision…", then "Your latest
  changes were saved as a revision." and a button back to All Posts; her unsaved text is kept
  as her autosave.
- Posts and Pages lists: a locked row shows a lock icon instead of the checkbox and, under the
  title, `<avatar 18> Maria Lopez is currently editing`; hovering shows the usual row actions.
- Trash on a locked post (row action): refused, "You cannot move this item to the Trash. Maria
  Lopez is currently editing." Bulk Move to Trash and Bulk Edit skip locked posts and say
  "1 post not updated, somebody is editing it." / "2 posts not updated, somebody is editing
  them." ("page"/"pages" on Pages).
- Leaving the editor releases the lock almost at once.

## What the original's code does
- `wp-admin/includes/post.php:wp_set_post_lock`: `update_post_meta(_edit_lock, "<time()>:<user>")`.
- `wp_check_post_lock`: reads `_edit_lock`; user = part after `:` (or `_edit_last` for old
  locks without it); the user must exist; returns that user when
  `time > now − 150` (filter `wp_check_post_lock_window`) and it is not the current user.
- `wp-admin/post.php` `edit`: if not locked by someone else → `wp_set_post_lock` and enqueue
  autosave; `get-post-lock=1` (Take over, nonce `lock-post_<id>`) → `wp_set_post_lock`, then
  back to the editor. `edit_post()` (every save) also calls `wp_set_post_lock`.
- `misc.php:wp_refresh_post_lock` (heartbeat, 10 s on the edit screen per `post.js`): locked by
  someone else → `lock_error` with "%s has taken over and is currently editing."; else renew
  the lock. On `lock_error` the page autosaves (`wp.autosave.server.triggerSave`) and shows the
  taken-over dialog.
- `ajax-actions.php:wp_ajax_wp_remove_post_lock` (on page unload): when the posted lock is the
  current user's, sets `_edit_lock` to `"<now − 150 + 5>:<user>"` (expires in 5 s).
- `misc.php:wp_check_locked_posts` + `class-wp-posts-list-table.php` (`wp-locked` class,
  `locked-info`): the lists' lock text "%s is currently editing".
- `post.php` `trash`: locked → `wp_die('You cannot move this item to the Trash. %s is currently
  editing.', 409)`. `edit.php` bulk trash: `++$locked; continue`. `includes/post.php:bulk_edit`:
  locked posts go to `$locked`, not updated. `ajax-actions.php:wp_ajax_inline_save` (Quick Edit):
  "Saving is disabled: %s is currently editing this post." / "… this page.".
- `revision.php`: restore refused when locked.

## What the database shows
Opening the block editor on post 43 wrote `_edit_lock = 1796698458:1`. Setting
`_edit_lock = <now>:2` made `wp_check_post_lock(43)` return 2 for user 1; `<now − 151>:2`
returned false. One `_edit_lock` row per post (updated in place); `_edit_last` is a separate
row written by saves.

## Anti-patterns
- Lock state pushed through a generic heartbeat poll that also carries autosave, nonces and
  list locks: ours refreshes the lock with one small action, and the lists read a query table
  that re-reads on its own.
- Restore silently ignored when locked: ours says why.

## What Vantage already does
- A read-only query table re-reads every 10 s for API clients (`vantage-api` "Live updates
  without refresh"): the lists and the editor see a new lock within 10 s, no timer of ours.
- Our own writes reach every client at once.

## Our design
- **`wp::lock_holder(db, post_id, user_id)`** in `lib/wp.rhai`: reads `_edit_lock`
  (`db.meta`), splits on `:`; user = second part, or `_edit_last` when there is none; the
  user must exist (`db.user`); returns that user id when `time > unix_now − lock_window()` and
  it is not `user_id`, else `()`. Used by `post_autosave`, `revision_restore`, `post_trash`,
  quick edit and bulk edit (chunk 01's actions call it; this note is their spec for the lock
  part).
- **`wp::set_lock(db, post_id, user_id)`**: upsert `_edit_lock = "<unix now>:<user_id>"` (patch
  the existing row, insert when none).
- **Action `post_lock_take`** (`kind: script`, label "Take over", params `post_id: int`,
  `take_over: bool`; returns `#{ locked_by: int, name: string }`): editors and admins only;
  when `take_over` is false and someone else holds the lock → returns that holder (no write);
  otherwise `wp::set_lock` and returns `locked_by: 0`. The editor calls it on open
  (`take_over: false`), every 30 s while open (`take_over: false`; a holder in the answer means
  someone took over → the taken-over dialog after a `post_autosave`), and on Take over
  (`take_over: true`).
- **Action `post_lock_release`** (params `post_id: int`): when `_edit_lock` is
  `"<t>:<session.user_id>"`, set it to `"<now − 150 + 5>:<user>"`; otherwise nothing. The editor
  calls it on route leave and `pagehide`.
- Chunk 01's save actions call `wp::set_lock` (as `edit_post` does).
- **Query table `admin_post_lock`** (`table/admin_post_lock.yaml`, read only): one row per post
  with an active lock: `wp_postmeta` `_edit_lock` joined to `wp_users`, columns `ID` (post id),
  `lock_user`, `lock_name`, `lock_time`, where
  `CAST(SUBSTRING_INDEX(meta_value, ':', 1) AS UNSIGNED) > UNIX_TIMESTAMP() − 150`.
  API entity `post_locks` (filter `ID`, `lock_user`). The editor and the lists join it in the
  page by post id (the lists read only the locks of the rows on screen:
  `.where("ID", "in", ids)`), and hide "currently editing" when `lock_user` is the signed-in
  user.
- **List behaviour** (01 and 02 list tables): locked rows show the lock icon instead of the
  checkbox and the "<name> is currently editing" line.
- **Trash and bulk**: `post_trash` (01) skips posts locked by someone else and returns
  `locked: n`; called with a single id from the row action it fails with
  "You cannot move this item to the Trash. <name> is currently editing." Bulk edit returns
  `locked: n` too; the list shows the plural message above.
- **Quick Edit** (01): refuses with "Saving is disabled: <name> is currently editing this post."

## How it is checked
- Scenario `tests/scenarios/08-revisions.yaml`, scenario `lock`: take, refused take, take over,
  release, trash of a locked post refused, bulk trash skips it, expired lock ignored.
- Live: open the same post as two users (desktop "view as" or two browsers); the second sees
  the dialog within one refresh.
