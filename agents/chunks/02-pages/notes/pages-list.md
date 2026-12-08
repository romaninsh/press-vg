# Pages list (hierarchy, states, views, filters, columns, row and bulk actions)

## What the user sees
`/wp-admin/edit.php?post_type=page`. Heading "Pages" with an "Add Page" button.

- **Views**: All (n) | Mine (n) | Published (n) | Drafts (n) | Pending | Scheduled | Private |
  Trash (n). A view with 0 rows is hidden (except All). Same rules as the Posts list: All leaves
  out `trash` and `auto-draft`; Mine = All with `post_author = me`.
- **Search box** "Search Pages". **Bulk actions** "Bulk actions / Bulk edit / Move to Trash" and
  Apply; in the Trash view "Restore / Delete permanently" and an **Empty Trash** button.
  **Filter by date** "All dates / December 2026" and Filter. No category filter.
- **Columns**: checkbox, Title, Author, Comments (bubble), Date. No Categories, Tags, Sticky.
  Sortable: Title, Comments, Date (Author and Parent are not offered as sort links). Screen
  caption: "Table ordered by Hierarchical Menu Order and Title. Ascending." until a column is
  clicked, then "Table ordered by Title." etc.
- **Hierarchy** (default view, no `orderby`): rows ordered by `menu_order`, then title, children
  directly under their parent, each level prefixed by one "— " (em dash and space):
  `About` / `— History` / `— Our team` / `Contact`. Grandchildren get "— — ". Seen on the seed:
  Careers (draft) 0, Privacy Policy 0, Sample Page 0, About 1, — History, — Our team, Contact 3.
- **Orphans**: a page whose parent is not in the list (parent trashed, or filtered out) is
  still shown with its dashes, followed by " | Parent Page: <parent title>":
  `— Test 02: Child | Parent Page: Test 02: Parent` (parent in the Trash).
  A child also carries a hidden "Child of <parent>" for screen readers.
- **State labels** after the title, " — " then comma-separated:
  `Password protected`, `Private` (not in the Private view), `Draft` (not in Drafts), `Pending`
  (not in Pending), `Scheduled`, and the page labels:
  `Front Page` (show_on_front = page and page_on_front = ID), `Posts Page` (show_on_front = page
  and page_for_posts = ID), `Privacy Policy Page` (wp_page_for_privacy_policy = ID, whatever
  show_on_front says). Seen: "Privacy Policy — Draft, Privacy Policy Page";
  "Test 02: Front — Front Page"; "Test 02: Parent — Posts Page".
- **Author**: display name, or "—" when `post_author` is 0 (the seeded pages show "— (no author)"
  for screen readers).
- **Comments**: the bubble of chunk 04 (approved count linking to the page's approved comments,
  pending count in a red circle linking to its pending comments, "—" when none).
- **Date**: "Published 2026/12/08 at 2:37 am", "Last Modified …" for drafts, "Scheduled …" — the
  Posts list's date column, unchanged.
- **Row actions** (hover): Edit | Quick Edit | Trash | View (Preview for draft/pending/future);
  in the Trash: Restore | Delete Permanently. Title links to the editor except in the Trash.
- **Paging**: 20 per page (Screen Options, `edit_page_per_page` user option). In hierarchical
  mode WordPress loads every page and pages the tree itself; when a page of results starts
  inside a subtree it repeats the ancestors on top.
- **Sorted or searched**: clicking a column header shows a flat list (no dashes). A search keeps
  the dashes computed from the real ancestry and adds " | Parent Page: X".
  Drafts and Pending views sort by modified date (flat).

## What the original's code does
- `wp-admin/includes/post.php:wp_edit_posts_query`: for a hierarchical type with no `orderby`,
  `orderby = 'menu_order title'`, `order = asc`, `posts_per_page = -1`; Drafts/Pending views get
  `orderby = modified` (Pending ascending).
- `class-wp-posts-list-table.php:prepare_items` sets hierarchical display only when the
  orderby is `menu_order title`; `_display_rows_hierarchical` splits top-level pages and
  children, pages the walk (`$start`, `$end`), appends orphans at the end at level 0;
  `_page_rows` recurses and, when a page starts inside a subtree, prints its ancestors first.
  It also repairs a page that is its own parent (`post_parent = 0`, a write on read).
- `column_title`: `str_repeat('— ', level)`; when level is unknown it walks the parents and sets
  `$parent_name`, printed as " | Parent Page: <name>" (`labels->parent_item_colon`).
- `wp-admin/includes/template.php:get_post_states`: the labels and their order (protected,
  private, draft, pending, sticky, scheduled, Front Page, Posts Page, Privacy Policy Page).
- `get_columns`: Comments column hidden in the pending, draft and future views.
- `get_sortable_columns` for pages: title asc, parent, comment_count, date.
- `handle_row_actions`: Edit, Quick Edit (not in Trash), Trash/Restore/Delete Permanently,
  View/Preview.

## What the database shows
Read only. `wp_posts` rows of `post_type = 'page'` with `post_parent`, `menu_order`; options
`show_on_front`, `page_on_front`, `page_for_posts`, `wp_page_for_privacy_policy` (currently
`posts`, 0, 0, 3). Nothing is written by listing (except WordPress's self-parent repair).

## Anti-patterns
- Self-parent repair on read (a write while listing): we don't write on read. A self-parent
  can't be saved by our actions (page-attributes note); a row that has one anyway is shown at
  level 0.
- Loading every page to page the tree in PHP: we compute the tree order in SQL and let the
  server page it.
- Orphans moved to the end of the list: ours sort under where their parent would be (the tree
  key comes from the real ancestry), and keep the " | Parent Page: X" hint. Users find a child
  next to its siblings; nobody relies on orphans being last.

## What Vantage already does
- Listing, filtering, sorting, counting and paging over an API entity: `useCollection`,
  `useCount`, `useWindow` on an entity with `filter:` and `sortable:`; nothing to build.
- Desktop: the existing `post` table and its binder page show pages (`post_type = page`) with
  `parent` and `children`; nothing to build.
- Access: the `admin` API's session (administrators and editors only until chunk 05); nothing new.

## Our design
- **Query table `admin_page`** (`table/admin_page.yaml`, datasource `wp`, read-only, id `ID`),
  `wp_posts` where `post_type = 'page'`. Columns:
  `ID, post_title, post_status, post_author, author_name, post_name, post_date, post_modified,
  month, has_password, comment_count, pending_comments, post_parent, parent_title, menu_order,
  depth, tree_key, page_template, page_state, haystack`.
  - `parent_title`: the parent's title (any status), `''` when none.
  - `depth`: number of ancestors (0 for top level), from chained `LEFT JOIN wp_posts` on
    `post_parent` (8 levels; a deeper page counts as depth 8 and sorts under its 8th ancestor:
    written in the table's comment).
  - `tree_key`: the sort key of the tree: for each ancestor from the root down, then the page
    itself, `LPAD(menu_order + 2147483648, 10, '0')`, the title, `CHAR(1)`, `LPAD(ID, 20, '0')`,
    joined by `CHAR(2)`. Ordering by it gives WordPress's order (siblings by menu_order, then
    title, children right after their parent).
  - `page_state`: `front` / `posts` / `privacy` / `''` from the four options (front and posts
    only when `show_on_front = 'page'`), so the list needs no option reads.
    Privacy and front can coincide in theory; then `front,privacy` (comma list).
  - `page_template`: `_wp_page_template` meta, `default` when none.
  - `pending_comments`: count of `wp_comments` with `comment_approved = '0'` and
    `comment_type <> 'note'` for the page (shared with chunk 04's bubble).
  - `haystack`: title, excerpt and content, as `admin_post`.
- **API entity `pages`** in `api/admin.yaml` over `admin_page`, `deny` all writes, columns as
  above, `filter: [post_status, post_author, month, post_title, haystack, post_parent, ID]`,
  `default_sort: tree_key`, `sortable: [tree_key, post_title, comment_count, post_date,
  post_modified]`.
- **Month filter**: generalise `admin_post_month` with a `post_type` column (id
  `<post_type>:<YYYYMM>`, keep `month` and `label`), filter `post_type`. The Posts list filters
  `post_type = post`; the Pages list `post_type = page`. No second near-copy table.
- **Web screen `/pages`** (`web/admin/src/pages/PageList.tsx`) built on the same list-table
  component as Posts (generalise `PostList` into a list table taking columns, views and row
  actions; do not copy it). Differences from Posts:
  - default sort `tree_key`; title cell prefixed by `"— ".repeat(depth)` only while sorted by
    `tree_key` (no dashes when sorted by another column, as WordPress).
  - " | Parent Page: {parent_title}" after the states when the row has a parent and the row
    directly above it on this page is not an ancestor (first rows of a page, or a parent that is
    filtered out or trashed).
  - the state labels from `page_state` added after the Posts labels: "Front Page",
    "Posts Page", "Privacy Policy Page"; Sticky never shown.
  - columns Title, Author ("—" when `author_name` is empty), Comments, Date; Comments hidden in
    the Drafts, Pending and Scheduled views (as Posts).
  - Drafts view sorts `-post_modified`, Pending `post_modified` (as Posts).
  - Row actions and bulk actions call the shared actions: `post_trash`, `post_restore`,
    `post_delete` (see page-trash-delete.md), quick edit `post_quick_edit` and bulk edit
    `post_bulk_edit` (page-quick-edit.md). Empty Trash calls `post_delete` with every id of the
    Trash view (as Posts).
  - "Add Page" opens `/pages/new`; Edit opens `/pages/:id/edit` (page-attributes.md).
  - View / Preview open the public site's URL for the page (chunk 07 builds it; until then the
    `guid`).
- **Menu**: Pages → All Pages (`/pages`), Add Page (`/pages/new`) in `Shell.tsx`.

## How it is checked
Reads and display, no scenario: `run_data_script` on `admin_page` ordered by `tree_key` must
return the seed in the order Careers (draft), Privacy Policy, Sample Page, About, History,
Our team, Contact, with depth 0,0,0,0,1,1,0 and `page_state` `privacy` on Privacy Policy;
side-by-side with `edit.php?post_type=page`.
