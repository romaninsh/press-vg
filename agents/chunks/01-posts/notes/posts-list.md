# Posts list additions: Sticky view, View/Preview, Extended view

The prototype's list (`web/admin/src/pages/PostList.tsx`, `admin_post`) is built. This note
adds what it lacks.

## What the user sees
- A "Sticky (N)" status link after Published (only when there are sticky posts that are
  published), listing published sticky posts (`edit.php?show_sticky=1`).
- Row actions: published and private posts "View"; draft, pending and scheduled posts
  "Preview"; none in the Trash. The title link opens the editor.
- Extended view (Screen Options): under each title the excerpt (the post's excerpt, or the
  first 55 words of its content with tags removed, then `…`).
- Page size from Screen Options (notes/screen-options.md).
- In the Trash view: an "Empty Trash" button next to the filters (notes/trash.md).

## What the original's code does
- `class-wp-posts-list-table.php:get_views`: the sticky count is published posts whose id is in
  `sticky_posts`; the link is shown only when that count is > 0 and the user can edit others'
  posts.
- `handle_row_actions` (1640–1665): "Preview" (`preview=true` link) for statuses in
  `draft`, `pending`, `future`; "View" for others that are viewable; nothing in the Trash.
- `column_title` in `excerpt` mode prints `the_excerpt()` (55 words, `[&hellip;]`).

## Anti-patterns
- None.

## What Vantage already does
- Counting per view: the prototype's `useCount` on the `posts` entity.

## Our design
- `admin_post` adds `summary`: `post_excerpt` when not empty, else `LEFT(post_content, 2000)`;
  the client strips tags and cuts to 55 words + `…` (Extended view only).
- Sticky view: `posts.where({ sticky: 1, post_status: "publish" })`; add `sticky` to the
  entity's `filter` list.
- View link: the public site's URL for the post (notes/editor.md "Web"); Preview link:
  `/posts/<id>/preview` in the admin app.

## How it is checked
Display only: compare the list with WordPress's for the same records (views and counts, row
actions per status, extended view), no scenario.
