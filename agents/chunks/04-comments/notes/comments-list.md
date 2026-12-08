# Comments list, views and counts, filters, columns, bubbles

## What the user sees
`/wp-admin/edit-comments.php`. Heading "Comments" (or "Comments on “<post title>”" with a
"View Post" link when opened from a post's bubble, `?p=<id>`); "Search results for: <text>"
under the heading after a search. The browser title is "Comments (5)" while comments wait.

- **Views**: All (31) | Mine (5) | Pending (5) | Approved (26) | Spam (5) | Trash (0). All views
  are always shown, also at 0 (unlike posts).
  - All = approved + pending (`comment_approved IN ('0','1')`); spam, trash and post-trashed
    are not in All.
  - Mine = comments whose `user_id` is me, approved or pending.
  - Pending = `'0'`, Approved = `'1'`, Spam = `'spam'`, Trash = `'trash'`.
  - Comments of type `note` (block-editor notes) are never counted or listed.
  - With `?p=<id>` every count is for that post only.
- **Search** "Search Comments": matches author name, email, URL, IP and content (LIKE, any
  part).
- **Filter by comment type**: "All comment types", "Comments" (`comment`), "Pings"
  (`pingback` + `trackback`); an option is shown only if comments of that type exist; button
  "Filter". The views keep the chosen type.
- **Bulk actions** (per view, see comment-moderation.md); **Empty Spam** / **Empty Trash**
  button in those views when they have rows.
- **Columns**: checkbox, **Author** (avatar, bold name, author URL without `http(s)://www.`,
  shortened to 49 characters, email as `mailto:` link, IP as a link searching that IP),
  **Comment** ("In reply to <parent author>." linking to the parent, then the text; row
  actions under it), **In response to** (post title linking to its editor, "View Post", the
  post's bubble: approved count linking to `?p=<id>&comment_status=approved`, pending count
  in a red circle linking to `?p=<id>&comment_status=moderated`; hidden with `?p=`),
  **Submitted on** ("2026/12/08 at 2:37 am", a link to the comment on the site when approved).
- **Sort**: Author (`comment_author`), In response to (`comment_post_ID`), Submitted on
  (`comment_date`); default newest first (`comment_date_gmt DESC`), caption "Ordered by Comment
  Date, descending.".
- **Paging**: 20 per page (Screen Options `edit_comments_per_page`), "31 items", page links.
- **Pending rows** have a pale yellow background and a red bar on the left; they show
  "Approve", approved rows show "Unapprove".
- Empty states: "No comments awaiting moderation." (Pending), "No comments found in Trash."
  (Trash), "No comments found." (others).
- **Menu bubble**: "Comments" in the admin menu carries a count bubble of pending comments
  (`awaiting-mod count-N`, hidden at 0), and the admin bar shows a speech-bubble icon with the
  same number ("N Comments in moderation" for screen readers).
- **Posts and Pages lists, Comments column**: the same bubble per post (approved count from
  `comment_count`, pending count of `'0'` comments); "—" when there are none; not a link for a
  trashed post.

## What the original's code does
- `wp-admin/includes/class-wp-comments-list-table.php:prepare_items`: status map
  `moderated → hold`, `approved → approve`, `all/mine → ''` (= approved or pending),
  `type__not_in = ['note']`, `search`, `user_id`, `post_id`, `type`, `orderby`, `order`.
- `get_views`: `wp_count_comments` (→ `wp-includes/comment.php:get_comment_count`: approved,
  awaiting_moderation, spam, trash, post-trashed, all = approved + pending, total = all + spam);
  Mine = `get_comments(user_id = me, count)`.
- `comment_type_dropdown`: options shown when `get_comments(type, count) > 0`.
- `wp-includes/class-wp-comment-query.php`: search columns `comment_author,
  comment_author_email, comment_author_url, comment_author_IP, comment_content`; `pings` =
  pingback + trackback; default order `comment_date_gmt DESC`; notes excluded unless asked.
- `column_author`, `column_comment`, `column_response`, `column_date`: the cells above.
  `get_pending_comments_num` counts `'0'` comments of type `<> note` per post.
- `wp-admin/includes/class-wp-list-table.php:comments_bubble`: the bubble rules.
- `wp-admin/menu.php`: `wp_count_comments()->moderated` in the Comments menu label;
  `wp-includes/admin-bar.php:wp_admin_bar_comments_menu` for the admin bar.
- `single_row`: a comment on a post the user can't edit or read is not shown (all posts for
  administrators and editors).

## What the database shows
Read only: `wp_comments` (31 listed, 5 spam). Seed: authors Jane Doe, Pierre M., Kenji, demo
(replies, `user_id = 1`); IPs and URLs empty. Comments with `comment_approved = 'post-trashed'`
(on a trashed post) appear in no view.

## Anti-patterns
- Counting views with six separate queries plus one per post for pending bubbles: ours reads
  counts through `useCount` per view (each a cheap COUNT) and the pending count per post as a
  column of the list's query table (one query for the page).
- The browser title count and the menu count refreshing only on page load: ours follow live
  changes of the entity (see "Live").

## What Vantage already does
- List, filter, search through a `haystack` column, sort, count and page an entity:
  `useCollection`, `useCount`, `useWindow`; nothing to build.
- Desktop: the existing `comment` table's binder page (with `meta` and `replies` tabs) for data
  review; its row actions get the moderation actions (comment-moderation.md).

## Our design
- **Query table `admin_comment`** (`table/admin_comment.yaml`, datasource `wp`, read-only,
  id `comment_ID`) over `wp_comments` with `comment_type <> 'note'`. Columns:
  `comment_ID, comment_post_ID, comment_author, comment_author_email, comment_author_url,
  comment_author_IP, comment_date, comment_date_gmt, comment_content, comment_approved,
  comment_type, type_group ('comment' | 'pings' | the type), comment_parent, parent_author,
  user_id, post_title, post_type, post_status, post_comment_count (wp_posts.comment_count),
  post_pending (pending comments of the post), haystack (author, email, URL, IP, content)`.
  Dates as text in site time, as `admin_post` does.
- **API entity `comments`** in `api/admin.yaml`, writes denied, `filter: [comment_approved,
  user_id, comment_post_ID, type_group, haystack]`, `sortable: [comment_author,
  comment_post_ID, comment_date_gmt]`, `default_sort: -comment_date_gmt`,
  `api: { refresh: 30 }` (comments also arrive from the public site's API and from WordPress
  itself; the admin must see them without reload; drop the refresh if both APIs share one
  change feed).
- **Pending bubble column on posts and pages**: add `pending_comments` to `admin_post` (and
  `admin_page`, chunk 02): `(SELECT COUNT(*) FROM wp_comments c WHERE c.comment_post_ID =
  wp_posts.ID AND c.comment_approved = '0' AND c.comment_type <> 'note')`.
- **Web screen `/comments`** (`web/admin/src/pages/CommentList.tsx`), built on the shared
  list-table component of chunk 01 (views, search, bulk bar, paging, row actions):
  - views with `useCount(db.comments.where(...))`: all `{comment_approved: {in: ["0","1"]}}`,
    mine adds `user_id: me.userId`, moderated `"0"`, approved `"1"`, spam, trash; every view
    shown, also at 0; URL `?comment_status=all|mine|moderated|approved|spam|trash`,
    `?comment_type=`, `?p=`, `?s=`.
  - type filter options from `useCount` of each `type_group`.
  - row classes `unapproved` for `'0'` (yellow, red left bar), action set per status.
  - author cell: initials avatar (Answers: no Gravatar), name, short URL, mailto email, IP link
    to `?s=<ip>`.
  - `?p=<id>`: heading "Comments on “<title>”" + "View Post"; column In response to hidden.
- **Menu bubble**: `Shell.tsx` shows `useCount(db.comments.where({comment_approved: "0"}))`
  after "Comments" (hidden at 0), and the admin bar comment icon with the same count.
- **Posts and Pages lists**: their Comments column renders the bubble from `comment_count` and
  `pending_comments` with the links above.

## How it is checked
Reads and display, no scenario: `run_data_script` counts on `admin_comment` per view equal
`wp_count_comments()` of the original (seed: 31 / 5 / 26 / 5 / 0); side-by-side with
`edit-comments.php`. The count rules that writes must keep are in comment-moderation.md.
