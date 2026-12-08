# Trash, Restore, Delete Permanently and Empty Trash for pages

## What the user sees
Row actions Trash / Restore / Delete Permanently, bulk "Move to Trash", in the Trash view bulk
"Restore" / "Delete permanently" and "Empty Trash". Notices as for posts, with "page":
"1 page moved to the Trash. Undo", "1 page restored from the Trash.", "1 page permanently
deleted." (and plurals). The Trash view lists trashed pages flat (no children under them);
their children stay in All with " | Parent Page: <trashed parent>".

After trashing the front page, Settings > Reading switches back to "Your latest posts", and
the page loses its "Front Page" label for good (restoring it doesn't bring the setting back).

## What the original's code does
- `wp-includes/post.php:wp_trash_post`: fires `wp_trash_post` (→ `_reset_front_page_settings_for_post`),
  adds `_wp_trash_meta_status` (previous status) and `_wp_trash_meta_time` (unix time),
  `wp_update_post(status trash)` (slug gets `__trashed`, old slug in `_wp_desired_post_slug`:
  chunk 01's rule), then `wp_trash_post_comments` (chunk 04: comments → `post-trashed`).
  Children are **not** touched.
- `_reset_front_page_settings_for_post` (on trash and before delete): if `page_on_front` is
  this page → `show_on_front = 'posts'`, `page_on_front = 0`; if `page_for_posts` is this page
  → `page_for_posts = 0` (`show_on_front` left as is); then `unstick_post` (posts only matter).
- `_reset_privacy_policy_page_for_post` (before **delete** only, not trash): if
  `wp_page_for_privacy_policy` is this page → `0`.
- `wp_untrash_post`: status `draft` (WordPress 5.6+; the project's decision already taken for
  posts), deletes both trash meta rows, `wp_untrash_post_comments`. Options are not restored.
- `wp_delete_post` (force): deletes `_wp_trash_meta_*`, term relationships, then
  **children of the same type get the deleted page's `post_parent`** (one UPDATE
  `post_parent = <its parent> WHERE post_parent = <id> AND post_type = 'page'`), revisions
  deleted (`post_type = revision`, `post_parent = id`), **attachments with `post_parent = id`
  get the deleted page's parent**, comments deleted with their meta (`wp_delete_comment` with
  force, children of comments re-parented, which doesn't matter as all go), post meta deleted,
  the row deleted.
- `wp-admin/edit.php` `delete_all` (Empty Trash): every trashed page of the type, each through
  `wp_delete_post`.

## What the database shows
Test 02 pages 57 (Parent, Posts Page) ← 58 (Child) ← 59 (Grandchild, draft); 60 (Front Page)
with comment 37. Options set to `show_on_front=page, page_on_front=60, page_for_posts=57`.
- Trash 60 and 57: both `trash`, slugs `…__trashed`, meta `_wp_trash_meta_status = publish`,
  `_wp_trash_meta_time`, `_wp_desired_post_slug`; page 60 also
  `_wp_trash_meta_comments_status = a:1:{i:37;s:1:"1";}`, comment 37 `post-trashed`,
  `comment_count` of 60 stays 1. Options now `posts`, `0`, `0`. Page 58 keeps `post_parent 57`.
- Restore both: `draft`, slugs back, all four meta rows gone, comment 37 back to `1`, options
  still `posts/0/0`.
- Delete 57 permanently: 58's `post_parent` becomes 0 (57's parent), 59 keeps 58, revision 61
  deleted with 57.
- Privacy page: set to 59, trash 59 → option still 59; delete 59 → option `0`.
(Options put back to `posts/0/0/3` afterwards.)

## Anti-patterns
- None to change. The "Front Page" setting lost on trash is surprising, but rows must match
  WordPress; the notice says so (below).

## What Vantage already does
- `atomic: true` actions: all rows of one trash/restore/delete land together or not at all.
- Chunk 01's `post_trash`, `post_restore`, `post_delete` (trash meta, `__trashed` slug, term
  recount, comment/meta deletion).

## Our design
Generalise the three chunk-01 actions instead of copying them (they now refuse anything but
`post_type = 'post'`):

- **`post_trash`**: accept `post_type in ['post', 'page']`. After the status change:
  - `wp::reset_front_page(options, id)`: `page_on_front == id` → `show_on_front = 'posts'`,
    `page_on_front = '0'`; `page_for_posts == id` → `page_for_posts = '0'`. Option values
    are text, as WordPress stores them (`update_option` of an int writes `0`).
  - `wp::unstick(options, id)` for posts (chunk 01's sticky helper).
  - `wp::trash_post_comments(...)` (chunk 04, post-trashed-comments.md).
  - The result adds `front_page_reset: true` when an option changed; the web notice then adds
    "Your homepage now shows your latest posts." (ours; WordPress says nothing).
- **`post_restore`**: accept pages; status `draft`; `wp::untrash_post_comments(...)`
  (chunk 04). Options untouched.
- **`post_delete`**: accept pages. Before deleting, `wp::reset_front_page` and
  `wp::reset_privacy_page(options, id)` (`wp_page_for_privacy_policy == id` → `'0'`). Then,
  for any type: children of the same `post_type` with `post_parent = id` → patched to the
  deleted row's `post_parent`; attachments with `post_parent = id` → same; revisions with
  `post_parent = id` deleted (with their meta). The rest as today (comments with commentmeta,
  postmeta, term relationships, recount).
- Option writes go through `table("option")` by `option_name`, patching the existing row. The
  four options exist from install; when one is missing, nothing is written for it (WordPress's
  `update_option` would add it; the difference can't show, as a missing option reads as 0).
- **Web**: Pages list uses the same calls as Posts; Empty Trash = `post_delete` with every id
  of `pages` where `post_status = trash`.

## Scenario
`tests/scenarios/pages.yaml`: `trash-front-page` (trash, restore, trash again, delete with
children re-parented) with what-ifs `posts-page`, `privacy-page`, `trash-post-type-guard`.
