# Trash, Restore, Delete Permanently, Empty Trash

The prototype has `post_trash`, `post_restore`, `post_delete` (built, `partly`). This note
specs what they miss and the new `posts_empty_trash`.

## What the user sees
- Posts list row action "Trash" and bulk "Move to Trash"; editor link "Move to Trash". Notice
  "1 post moved to the Trash. Undo" / "N posts moved to the Trash. Undo".
- Trash view: row actions "Restore" and "Delete Permanently"; bulk "Restore" and "Delete
  permanently"; button "Empty Trash" next to the filters (only when the Trash has posts).
  Notices "N posts restored from the Trash." (one post: followed by an "Edit Post" link),
  "N posts permanently deleted."
- The post's comments disappear from the Comments screen while it is in the Trash
  (chunk 04 shows them nowhere; WordPress lists `post-trashed` comments under no view).

## What the original's code does
- `wp_trash_post` (post.php 4084): refuses a post already in the Trash; adds
  `_wp_trash_meta_status` (previous status) and `_wp_trash_meta_time` (unix time); updates
  the post to `trash` through `wp_update_post` (so `post_modified` moves, the slug becomes
  `<slug cut to 191>__trashed` with `_wp_desired_post_slug` = the old slug, term counts drop);
  then `wp_trash_post_comments` (4268): stores every comment's `comment_approved` in
  `_wp_trash_meta_comments_status` (serialized map comment id → status) and sets all of them
  to `post-trashed`. `comment_count` on the post is not changed. Sticky stays in
  `sticky_posts`.
- `wp_untrash_post` (4168): since WordPress 5.6 the post comes back as **draft** (attachments
  `inherit`), whatever it was before (filter `wp_untrash_post_status`); deletes the two trash
  meta rows; `wp_update_post`: `_wp_desired_post_slug` is put back as the slug and deleted,
  `post_modified` moves; `wp_untrash_post_comments` (4329) puts each comment's stored status back
  (`post-trashed` → `0`) and deletes `_wp_trash_meta_comments_status`.
- "Undo" after trashing is the same untrash (edit.php 453), so in WordPress Undo turns a
  published post into a draft.
- `wp_delete_post($id, true)` (3834): `_reset_front_page_settings_for_post` (unsticks it,
  resets `page_on_front`/`page_for_posts` for pages), deletes the trash meta, the term
  relationships (counts recounted), revisions (`post_type revision`, `post_parent = id`, each
  with its meta), moves attachments and same-type children to the deleted post's parent,
  deletes its comments and their commentmeta, its postmeta, nav menu items pointing at it
  (`_wp_delete_post_menu_item`), then the row.
- Empty Trash (`edit.php` `delete_all`, 102): every `post` in `trash` the user may delete,
  through `wp_delete_post`; notice "N posts permanently deleted."

## What the database shows
Post 47 published with comments 38 (approved) and 39 (pending), then trashed:
`post_status trash`, `post_name test-01-publish-me__trashed`, `post_modified` moved, dates kept,
meta `_wp_trash_meta_status publish`, `_wp_trash_meta_time 1796698501`,
`_wp_desired_post_slug test-01-publish-me`,
`_wp_trash_meta_comments_status a:2:{i:38;s:1:"1";i:39;s:1:"0";}`; comments
`post-trashed`; `comment_count` stays 1; Uncategorized 5 → 4, "city break" 3 → 2.
Restored: `post_status draft`, slug back, the four meta rows gone, comments `1` and `0` again,
`post_date_gmt` kept (not floating: it had been published).
Draft 53 (empty slug, floating date) trashed: WordPress set `post_date` and `post_date_gmt` to
now and `post_name` to `__trashed` with an empty `_wp_desired_post_slug` row.

## Anti-patterns
- Trashing a draft stamps its floating date and renames its empty slug to `__trashed`
  (both side effects of running the trash through the general save). We don't: a trashed
  draft keeps its dates and its empty slug, and no empty `_wp_desired_post_slug` row is written.
  WordPress opens and restores such rows correctly.
- "Undo" that doesn't undo: in WordPress it restores as a draft. Ours puts the post back in the
  status it had (questions.md D5). "Restore" in the Trash follows WordPress 5.6+ (draft).
- Deleting row by row (one query per meta row) is forced on us by `delete_all()` being refused on
  MySQL (FEEDBACK.md); keep the prototype's `wp::delete_rows` until that is fixed.

## What Vantage already does
- `atomic: true` on every one of these actions: the post, its meta, comments and counts change
  together or not at all; nothing to build.

## Our design
Move the per-post work into `lib/wp.rhai` so the row, bulk, editor and Empty Trash paths share
it (the three prototype actions keep their names and params and call these):

- `wp::trash_post(db, id, ctx)` → `true` when trashed. Skips a missing post, another type, or
  one already in the Trash. Writes `_wp_trash_meta_status` (replacing an old one), and
  `_wp_trash_meta_time` (unix seconds as text); slug: non-empty and not already ending in
  `__trashed` → `_wp_desired_post_slug` row + `<slug cut to 191 chars>__trashed`; status
  `trash` and `post_modified(_gmt)` = now through `wp::write_post` (`update_modified: true`,
  no `user_id`, dates untouched: pass no `date_set` and treat a floating draft as fixed, see
  anti-patterns); comments: `wp::trash_post_comments(db.comment, db.meta, id)`, specced by
  chunk 04 (agents/chunks/04-comments/notes/post-trashed-comments.md: one
  `_wp_trash_meta_comments_status` row = `php::serialize` of comment id → status, every
  comment `post-trashed`, `comment_count` untouched); terms recounted.
- `wp::untrash_post(db, id, status, ctx)`: only a trashed post of type `post`; new status =
  `status` (`()` → `draft`); deletes `_wp_trash_meta_status`, `_wp_trash_meta_time`; slug back
  from `_wp_desired_post_slug` (then deleted), or by removing a `__trashed` ending (the
  prototype's fallback); `write_post` with the new status (`post_modified` now; the slug passes
  through `free_trashed_slug` and `unique_post_slug` like any save, so a published restore
  can't collide); comments back with chunk 04's `wp::untrash_post_comments(db.comment, db.meta, id)`
  (`post-trashed` → `"0"`, the meta deleted); terms recounted.
- Chunk 02 generalises these to pages (front page / posts page / privacy page options, children
  moving up); the helpers take the post's own `post_type` and must not assume `post`.
- `wp::delete_post(db, id)`: the prototype's steps plus: `unstick`; revisions
  (`post_type revision`, `post_parent = id`) and their postmeta deleted; attachments and posts
  of type `post` with `post_parent = id` get `post_parent` = the deleted post's parent;
  `nav_menu_item` posts whose `_menu_item_object_id` is the id and `_menu_item_type` is
  `post_type`, with their meta (chunk 09 owns menus; the clean-up belongs here).
- `post_trash` (prototype): body becomes a loop over `wp::trash_post`. Returns `#{ moved }`.
- `post_restore` (prototype): new optional param `previous_status` (bool, default false). False
  (Restore) → `draft`; true (Undo) → the stored `_wp_trash_meta_status` (`draft` when none).
  Returns `#{ restored }`.
- `post_delete` (prototype): a loop over `wp::delete_post` for trashed posts only (unchanged
  rule). Returns `#{ deleted }`.
- `posts_empty_trash` (new, `action/posts_empty_trash.yaml`), `kind: script`, `atomic: true`,
  `label: Empty Trash`, no params: every `post` row with `post_status trash` through
  `wp::delete_post`. Returns `#{ deleted }`. Listed in `api/admin.yaml` `actions:`; on the
  desktop a toolbar entry on `page/posts.yaml`.
- Web: the Undo link calls `post_restore` with `previous_status: true`; "Empty Trash" button
  with a confirmation ("Permanently delete all N posts in the Trash?", ours: WordPress has
  none) in the Trash view; the single-restore notice gets an "Edit Post" link.

## Scenario
tests/scenarios/posts-trash.yaml: `trash` (trash with comments, undo, restore to draft, slug
freed and reclaimed, counts), `delete` (delete permanently with revisions, sticky and comments;
Empty Trash), refusals.
