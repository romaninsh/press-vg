# Comments on trashed posts (post-trashed) and on deleted posts

## What the user sees
Trashing a post or page with comments makes those comments vanish from every Comments view
(All, Pending, Approved, Spam, Trash) and from the counts; the post's bubble in the Trash view
of the Posts list still shows its approved number (not a link). Restoring the post brings every
comment back exactly as it was (approved, pending, spam or trash). An Edit link to such a
comment says "You cannot edit this comment because the associated post is in the Trash.
Please restore the post first, then try again." Deleting the post permanently deletes its
comments.

## What the original's code does
- `wp-includes/post.php:wp_trash_post` → `wp_trash_post_comments($post)`: reads every comment
  of the post (`comment_ID, comment_approved`, all statuses, all types), stores the map
  `{comment_ID: status}` serialized in post meta `_wp_trash_meta_comments_status`
  (`add_post_meta`), then one UPDATE sets `comment_approved = 'post-trashed'` for all of them.
  **`comment_count` is not recounted** (stays as before). Nothing when the post has no
  comments (no meta row).
- `wp_untrash_post` → `wp_untrash_post_comments`: reads the map; for each status group one
  UPDATE back to it (`post-trashed` in the map, which "shouldn't happen", becomes `'0'`);
  deletes the meta. No recount.
- `wp_delete_post`: deletes every comment of the post with `wp_delete_comment(force)` (meta
  included), newest first, counting deferred.
- `get_comment_count` counts `post-trashed` separately; no admin view lists them.
- `wp-admin/comment.php` refuses any action on a comment whose post is trashed.

## What the database shows
Post 67 (Test 04) with comments 41 `'0'`, 42 `'1'`, 43 `'1'` (pingback), 44 `'1'`; trash:
all four `post-trashed`; `wp_postmeta _wp_trash_meta_comments_status =
a:4:{i:41;s:1:"0";i:42;s:1:"1";i:43;s:1:"1";i:44;s:1:"1";}`; `comment_count` stays 3.
Comment views: Approved 28 → the post's three disappear, Pending loses one.
Untrash: 41 `'0'`, 42–44 `'1'`; the meta row deleted; `comment_count` 3; post status `draft`.
Same on a page (page 60, comment 37: `a:1:{i:37;s:1:"1";}`).

## Anti-patterns
- None to change: the serialized map is WordPress's own format and must stay readable by it.

## What Vantage already does
- `atomic: true` on `post_trash` / `post_restore`: the status of the post, its comments and the
  meta change together.

## Our design
- **`lib/wp.rhai`**:
  - `trash_post_comments(comments, postmeta, post_id)`: list the post's comments ordered by
    `comment_ID`; none → nothing; else insert postmeta `_wp_trash_meta_comments_status` =
    `php::serialize` of the map `comment_ID (int) → status (string)` (WordPress writes
    `a:N:{i:<id>;s:<len>:"<status>";…}`), then patch each to `post-trashed`.
  - `untrash_post_comments(comments, postmeta, post_id)`: read the meta (absent → nothing),
    `php::unserialize`, patch each listed comment that still exists to its status
    (`post-trashed` → `'0'`), delete the meta row(s).
  - Both rely on `lib/php_serialize.rhai` (chunk 01, Answers Q2).
- **`post_trash`** calls `trash_post_comments` after the status change; **`post_restore`**
  calls `untrash_post_comments`; neither recounts `comment_count` (as WordPress).
  `post_delete` already deletes comments and their meta (chunk 01).
- Every comment action runs `wp::comment_guard` (comment-moderation.md), so nothing changes a
  comment of a trashed post.
- `admin_comment` exposes `post_status`; views filter on `comment_approved`, so
  `post-trashed` rows never show, as in WordPress.

## Scenario
`tests/scenarios/comments.yaml`: `post-trashed` (trash the post: statuses and meta, count
unchanged; approving refused; restore: statuses back, meta gone).
