# Activity widget (Publishing Soon, Recently Published, Recent Comments)

## What the user sees
Dashboard (`/wp-admin/`, ours `/`), widget **Activity** (left column, under At a Glance):
- **Publishing Soon**: up to 5 scheduled posts, soonest first. Each line: a grey date then the
  linked title: `Dec 12th, 4:46 pm  Coming soon: spring timetable`.
- **Recently Published**: up to 5 published posts, newest first, same line shape
  (`Today, 2:56 am  Test 01: Scheduled`).
- Dates: "Today" or "Tomorrow" when the post's local date is today/tomorrow (site time zone),
  "Mar 5th 2027" for another year, else "Dec 12th"; then ", " and the time in the site's time
  format (`g:i a` → "4:46 pm"). The title links to the editor (or the post's page for people
  who can't edit it, from chunk 05); "(no title)" for an empty title.
- **Recent Comments**: up to 5 comments, newest first, approved and pending only (no spam, no
  trash), any type (comments, pingbacks, trackbacks) except block-editor notes. Each:
  - avatar (initials, our decision) and `From <author link> on <post title link> [Pending]`
    (`[Pending]` only on unapproved); for a pingback/trackback: `Pingback on <post> [Pending]`
    with the author name on the next line;
  - the excerpt: tags stripped, line breaks as spaces, first 20 words then "…"
    ("Password protected" for a password-protected post);
  - on hover the row actions: `Approve` or `Unapprove` (whichever applies) | `Reply` | `Edit` |
    `Spam` | `Trash` | `View` (View only on approved comments). Reply opens the inline reply
    form under the comment (Reply to Comment, textarea, **Reply** / Cancel); Edit goes to the
    comment editor (chunk 04). Spam and Trash remove the row and show "Comment by <author>
    moved to the Trash. Undo" / "Comment by <author> marked as spam. Undo"; Undo puts it back.
  - under the list: "All (41) | Mine (6) | Pending (8) | Approved (33) | Spam (5) | Trash (0)",
    each linking to the Comments screen with that view.
- With nothing in any section: "No activity yet!".

## What the original's code does
- `wp-admin/includes/dashboard.php:wp_dashboard_site_activity`: two
  `wp_dashboard_recent_posts` calls (`future` ASC `max 5`, `perm editable`; `publish` DESC
  `max 5`, `perm readable`, `post_type post` only) and `wp_dashboard_recent_comments(5)`.
- `wp_dashboard_recent_posts`: the date rule above (`current_time('Y-m-d')`, `+1 day`,
  `current_time('Y')`), formats `M jS` / `M jS Y`, `get_the_time()` = `time_format` option;
  link = edit link when the user can edit, else the permalink.
- `wp_dashboard_recent_comments`: `get_comments(number 25, offset)` (default status `all` =
  approved + pending; WordPress 6.9+ leaves out `note` comments by default), skipping comments
  on posts the user can't read (password-protected included) until 5 are found; then
  `WP_Comments_List_Table::views()` and the hidden reply form (`wp_comment_reply`) and trash
  notice (`wp_comment_trashnotice`).
- `_wp_dashboard_recent_comments_row`: actions in the order Approve, Unapprove, Reply, Edit,
  Spam, Trash (Delete Permanently instead when `EMPTY_TRASH_DAYS` is 0), View; the approve /
  unapprove pair shows one according to status (CSS), View hidden unless approved.
- `comment.php:get_comment_excerpt`: `strip_tags`, newlines → spaces, `wp_trim_words(…, 20,
  '&hellip;')`.

## What the database shows
Read only. Seen live (2026-12-08): Publishing Soon "Dec 12th, 4:46 pm Coming soon: spring
timetable"; Recently Published "Mar 5th 2027, 9:30 am Test 01: Scheduled" (a published post
dated next year), "Today, 2:56 am test05 reassigned post", …; Recent Comments with Jane Doe's
pending comment, a pingback "Pingback on Test 04: Post with comments [Pending]"; counts "All
(41) | Mine (6) | Pending (8) | Approved (33) | Spam (5) | Trash (0)".

## Anti-patterns
- Fetching 25 comments and filtering in PHP until 5 readable remain (repeated queries): ours
  asks the server for 5 the user may read (access rules on the entity from chunk 05).
- Moderation links as GET URLs with nonces: ours calls chunk 04's actions.

## What Vantage already does
- Lists with `where`, `sort` and a window of 5 from existing entities, live: `useCollection`;
  nothing to build.
- Counts per view: `useCount` on chunk 04's comments entity with the view's filter.

## Our design
- **Publishing Soon**: entity `posts` (01, `admin_post`) `.where("post_status", "future")
  .sort("post_date")` window 5. **Recently Published**: `.where("post_status", "publish")
  .sort("-post_date")` window 5. Both need nothing new.
- **Recent Comments**: chunk 04's comments entity (expected name `comments` over a query table
  `admin_comment`); the dashboard needs these columns on it, which 04 must provide (this note
  is the requirement): `comment_ID`, `comment_post_ID`, `post_title`, `post_status`,
  `post_has_password`, `comment_author`, `comment_author_url`, `comment_author_email`,
  `comment_approved`, `comment_type`, `comment_parent`, `comment_date`, `comment_date_gmt`,
  `excerpt` (SQL: tags stripped with `REGEXP_REPLACE(comment_content, '<[^>]*>', '')`, newlines
  to spaces; the page trims to 20 words + "…"; "Password protected" when the post has one),
  `user_id`. Query: `comment_approved IN ('0','1')`, `comment_type <> 'note'`, sort
  `-comment_date_gmt`, window 5.
- **Row actions** call chunk 04's actions (names owned by 04; expected `comment_approve`,
  `comment_unapprove`, `comment_spam`, `comment_unspam`, `comment_trash`, `comment_untrash`,
  `comment_reply`). No new action in this chunk. Undo calls the reverse action.
- **Views line**: `useCount` for each of chunk 04's views (All = approved + pending; Mine =
  `user_id = me`; Pending `0`; Approved `1`; Spam; Trash), links to `/comments?status=<view>`.
- **Dates**: a shared helper `web/admin/src/lib/wpdate.ts` (`dashboardDate(postDate,
  siteNow)`) implementing the Today/Tomorrow/`M jS`/`M jS Y` rule with PHP-style formats
  (`S` = st/nd/rd/th), and the `time_format` / `date_format` options from the site entity
  (chunk 06 adds them to `admin_site`; until then `g:i a` and `F j, Y`). "Today" compares the
  post's local `post_date` text with the site's local today (from `gmt_offset` /
  `timezone_string`), never the browser's time zone.
- **Component** `ActivityWidget` in `web/admin/src/pages/dashboard/` with the three sections
  and the empty state; it hides a section with no rows, as WordPress.

## How it is checked
Display only (no scenario; moderation writes are chunk 04's scenarios): side by side with
`/wp-admin/` on the same data: same five posts in each section, same date strings, same five
comments and counts.
