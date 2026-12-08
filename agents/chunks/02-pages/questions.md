# 02 Pages: questions

## Open
- None for the user.
- For the coordinator: chunk 01's action names `post_save`, `post_quick_edit` and
  `post_bulk_edit` are assumed here (01's notes didn't exist yet). If 01's analyst names them
  differently, rename them in `notes/page-attributes.md`, `notes/page-quick-edit.md` and
  `tests/scenarios/pages.yaml`; the arguments assumed are listed in the scenario file's header.

## Answered (default taken)
- Q1 (Parent loop, 2026-12-08): /wp-admin/post.php?post=34&action=edit, Page Attributes.
  WordPress silently sets the parent to "no parent" when the chosen parent is the page itself
  or one of its sub-pages. Default taken: refuse with "A page can't be a sub-page of itself or
  of one of its sub-pages." (the dropdown never offers them, so only API clients see it).
  → specced
- Q2 (Orphans in the list, 2026-12-08): /wp-admin/edit.php?post_type=page with a trashed
  parent. WordPress lists children of a missing parent at the end of the list. Default taken:
  keep them in tree position (under where the parent sorts) with " | Parent Page: X", as
  WordPress shows them in search. → specced
- Q3 (Trashing the front page, 2026-12-08): Settings > Reading switches back to "Your latest
  posts" and doesn't come back on restore. Default taken: same rows as WordPress, plus a line
  in our notice "Your homepage now shows your latest posts." → specced
- Q4 (Page templates, 2026-12-08): the list is the copy's own theme's: "Default template" and
  "Page No Title" (TT5's), kept in `lib/wp.rhai` `page_templates()`; chunk 07 renders
  `page-no-title` without the title. → specced
- Q5 (Bulk edit skips, 2026-12-08): WordPress skips the new parent and its ancestors without
  naming them. Default taken: skip the same pages and name them in the notice. → specced
- Q6 (Quick edit pings, 2026-12-08): WordPress writes `ping_status = closed` on every page quick
  edit. Default taken: write the same (rows match WordPress). → specced

## Implementer decisions
- I1 Action names checked against chunk 01: `post_save`, `post_quick_edit`, `post_bulk_edit`,
  `post_trash`, `post_restore`, `post_delete` as assumed. Differences adapted in
  `tests/scenarios/pages.yaml`: Quick Edit takes `allow_comments: bool` (01's), not
  `comment_status`; Bulk Edit returns `skipped` as a count (01's) plus `skipped_titles`
  (the names for the notice). `posts_empty_trash` and `post_new` take an optional
  `post_type` (`page`) instead of a second action.
- I2 `tests/fixtures/pages.json`: real id column names (`ID`, `meta_id`, `comment_ID`,
  `option_id`), dates as text `YYYY-MM-DD HH:MM:SS`, `admin_identity` rows 0 and 1, and the
  options the save path reads (`home`, `timezone_string`, defaults).
- I3 `tree_key` uses `HEX(WEIGHT_STRING(LEFT(title, 64)))` per level, not the raw title: the
  collation's own sort weights, so the text order of the key is MySQL's `ORDER BY menu_order,
  post_title` (control characters as separators are ignorable in `utf8mb4_unicode_520_ci`).
  Levels joined by `/`; a descendant's key starts with its ancestor's key + `/` (the Parent
  dropdowns use that to leave out a page's subtree). Titles past 64 characters sort by their
  first 64.
- I4 Trashing a post doesn't unstick it in the copy (chunk 01's tested behaviour and its
  `posts-trash` scenario); `_reset_front_page_settings_for_post`'s unstick is left to 01.
  Delete still unsticks.
- I5 Page slugs: unique among pages **and attachments with the same parent** (attachments of
  other parents no longer block a page slug); `page2`-style and `123` slugs get `-2`.
- I6 Quick Edit for a page with no `allow_comments` sent leaves `comment_status` unchanged
  (01's "absent = unchanged"); the web form always sends it, so the WordPress rule
  (unticked = closed) holds from the screen. Pings are always written `closed`.
- I7 Pages list: the Comments column (and its sort) is hidden in Drafts, Pending and
  Scheduled; Drafts sort by modified newest first, Pending oldest first. Applied to Posts too,
  as WordPress does (pages-list.md says "as Posts").
- I8 View links of pages use `siteUrl/?page_id=N` until chunk 07 decides page permalinks.
- I9 When a page of results starts inside a subtree, ours shows " | Parent Page: X" on the
  first child instead of repeating the ancestors at the top (WordPress's way).
- I10 Screen Options: `edit-page` (`edit_page_per_page`, `manageedit-pagecolumnshidden`) and
  `page` (`metaboxhidden_page`, `screen_layout_page`) added to `screen_options_get/_save`;
  the Comments box (`commentsdiv`) hidden by default, as WordPress.
- I11 Desktop: `page/posts.yaml` row entries Save…, Quick Edit…, Move to Trash, Restore, Delete
  Permanently now cover pages (the forms carry Parent, Order, Template); toolbar "Add New
  Page" and "Empty Pages Trash".
- I12 Not verified live: MCP writes are off, so no page save reached MySQL from me; every
  write path is covered by `pages.yaml` (17/17 steps).

## Postponed
- None.

## Test records (in the original)
- page 58 "Test 02: Child" (published, template `page-no-title`, now top level after its parent
  was deleted), created to watch parent, template and re-parenting.
- page 60 "Test 02: Front" (draft after restore) with comment 37 "Test 04: comment on a page",
  created to watch the front-page reset and `_wp_trash_meta_comments_status`.
- pages 57 "Test 02: Parent" and 59 "Test 02: Grandchild": created, then deleted permanently
  (with revision 61).
- [x] options `show_on_front`, `page_on_front`, `page_for_posts`, `wp_page_for_privacy_policy`
  changed for the test and put back to `posts`, `0`, `0`, `3`.
