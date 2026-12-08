# Dashboard (minimal): At a Glance, Quick Draft

Chunk 10 adds Activity, Recent Drafts, the Welcome panel and hiding widgets. Here: the two
widgets, two columns, in WordPress's order (At a Glance left, Quick Draft right).

## What the user sees
`wp-admin/index.php`, heading "Dashboard".
- **At a Glance**: "N Published posts" (link: Posts, Published view), "N Published pages"
  (link: Pages, Published; chunk 02), "N Comments" (approved) and "N Comments in moderation"
  (hidden at 0; both link to Comments, chunk 04); singular forms "1 Published post",
  "1 Comment", "1 Comment in moderation". WordPress's line "WordPress 7.1.5 running Twenty
  Twenty-Five theme." is left out (it names WordPress). When the option `blog_public` is `0`:
  "Search engines discouraged" (link to Settings > Reading, chunk 06).
- **Quick Draft**: "Title" input, "Content" textarea ("What’s on your mind?" placeholder),
  "Save Draft" button. After saving: "Draft created successfully." and the form clears; an
  empty title and content: "Cannot create a draft post with empty title and content."
  ("Your Recent Drafts" under it is chunk 10.)

## What the original's code does
- `wp-admin/includes/dashboard.php:wp_dashboard_right_now` (300): `wp_count_posts` publish
  counts for posts and pages; `wp_count_comments` approved and moderated (`comment_approved`
  `1` / `0`, notes excluded).
- `wp_dashboard_quick_press` (551): pre-creates an auto-draft per user on every dashboard view,
  remembered in usermeta `wp_dashboard_quick_press_last_post_id`.
- `wp-admin/post.php` `post-quickdraft-save` (73): trims title and content; both empty →
  the message above; `comment_status`/`ping_status` from the defaults; with the block editor
  active it wraps the content in a paragraph block (`<!-- wp:paragraph -->…`, line breaks to
  `<br />`); then `edit_post()` on the pre-created auto-draft (status from it: `draft`),
  "Draft created successfully."

## What the database shows
Usermeta `wp_dashboard_quick_press_last_post_id = 4` for demo (an auto-draft kept around).
A quick draft is a normal draft: floating date (GMT zero), empty slug, default category,
`_edit_last`, guid `<home>/?p=<id>`.

## Anti-patterns
- A database row created on every dashboard view, before the user types anything. Ours inserts
  the draft only when "Save Draft" is pressed, and doesn't write
  `wp_dashboard_quick_press_last_post_id`. The rows look the same to WordPress.
- Block-paragraph wrapping belongs to the block editor, which we don't use (decided): the
  content is stored as typed, line breaks kept; the public site adds paragraphs on display as
  WordPress themes do (chunk 07).

## What Vantage already does
- Counts: one query table row read through an entity; the dashboard re-reads it (query tables
  refresh every 10 s over the API).
- The save: a script action.

## Our design
- Query table `admin_glance` (`table/admin_glance.yaml`): one row, id 1, columns
  `published_posts`, `published_pages` (`wp_posts` type post/page, status publish),
  `approved_comments`, `moderated_comments` (`wp_comments` `comment_approved` `1` / `0`,
  `comment_type <> 'note'`), `blog_public` (option text). Entity `glance` in `api/admin.yaml`.
- Action `quick_draft` (`action/quick_draft.yaml`), `kind: script`, `atomic: true`,
  `label: Save Draft`, params `post_title`, `content` (strings). Returns `#{ id }`.
  Body: `can_edit_posts`; trim both; both empty → `fail("Cannot create a draft post with empty title and content.")`;
  insert the row as `post_new` does, then `wp::write_post` with status `draft`, the title,
  `post_content = html::sanitize(content)`, `ctx.user_id` (gives the default category,
  `_edit_last`, floating date).
- Web: route `/dashboard` (the shell's first menu entry), the default route after sign-in
  stays `/posts` until chunk 10 (WordPress lands on the Dashboard; chunk 10 switches it).

## Scenario
tests/scenarios/posts.yaml, scenario `quick-draft` (draft written with default category and
floating date; empty refused). At a Glance is a read: checked by comparing the numbers with
WordPress's dashboard.
