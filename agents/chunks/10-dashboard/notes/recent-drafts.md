# Quick Draft: Your Recent Drafts

## What the user sees
Under chunk 01's Quick Draft form (Title, Content "What's on your mind?", **Save Draft**):
"Your Recent Drafts", then up to 3 of the signed-in user's drafts, most recently modified
first. Each: the linked title (to the editor; "(no title)" when empty) and the date
("December 8, 2026", the post date in `F j, Y`), then the first 10 words of the content with
"…" when cut. "View all drafts" (top right of the list) appears when the user has more than 3
drafts and opens the Posts list's Drafts view. A draft saved with Quick Draft appears at the
top at once. Nothing is shown when the user has no drafts.

## What the original's code does
- `dashboard.php:wp_dashboard_recent_drafts`: `get_posts(post_type post, post_status draft,
  author = current user, posts_per_page 4, orderby modified DESC)`; "View all drafts" when 4
  came back (`count > 3`, link `edit.php?post_status=draft`); shows 3; title
  `_draft_or_post_title`; `<time>` = `get_the_time('c')` and `get_the_time('F j, Y')` (the
  post's `post_date`); `wp_trim_words(post_content, 10)` (tags stripped, "…").
- `post.php` `post-quickdraft-save` (chunk 01): saves the auto-draft as a draft and re-renders
  the widget, so the new draft shows first.

## What the database shows
Read only. Live: "Test 01: Publish me — December 8, 2026 — Hello", "Draft: conference notes —
December 4, 2026 — There is a lot more to say, but that will…".

## Anti-patterns
- The "View all drafts" link goes to all drafts, not the user's: kept (familiar), it is
  WordPress's link.

## What Vantage already does
- A live window of 4 rows from the `posts` entity; the Quick Draft save arrives at once.

## Our design
- Entity `posts` (01): `.where("post_status", "draft").where("post_author", me)
  .sort("-post_modified")` window 4; show 3; "View all drafts" when 4 came back →
  `/posts?post_status=draft`.
- 10-word preview: add a column `content_preview` to `admin_post` (01's query table, extended
  here): `LEFT(TRIM(REGEXP_REPLACE(REGEXP_REPLACE(post_content, '<!--.*?-->|<[^>]*>', ' '),
  '[[:space:]]+', ' ')), 300)`; the page cuts it to 10 words and adds "…" when cut. Block
  comments are stripped with the tags.
- The date uses the fixed format `F j, Y` (not the `date_format` option), through `wpdate.ts`.
- Component `RecentDrafts` rendered inside 01's `QuickDraftWidget`.

## How it is checked
Display only: same three drafts as `/wp-admin/` for user demo; save a Quick Draft and see it on
top in both.
