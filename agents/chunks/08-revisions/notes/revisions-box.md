# Revisions in the editor: "Revisions: N Browse" and the Revisions box

## What the user sees
Classic editor (`post.php?post=N&action=edit`, our `/posts/:id/edit`, `/pages/:id/edit`):
- **Publish box**, a line under Visibility/Publish date: a clock-back icon, "Revisions: **3**"
  and a "Browse" link (screen-reader text "Browse revisions"). Shown only when the post has
  more than one revision row (autosaves count) and is not an auto-draft. Browse opens the
  compare screen on the latest revision.
- **Revisions box** (`revisionsdiv`, title "Revisions", main column, below the editor), shown
  only when there is more than one revision; hidden by default (Screen Options checkbox
  "Revisions", the editor's `metaboxhidden_post` / `metaboxhidden_page` defaults of chunk 01).
  A list, newest first, one line each:
  `<avatar 24> <author display name>, <N minutes> ago (<December 8, 2026 @ 02:53:25>)`, the date
  linking to the compare screen for that revision; autosaves end in ` [Autosave]`.

## What the original's code does
- `wp-admin/includes/meta-boxes.php:register_and_do_post_meta_boxes`: when the type supports
  revisions and the post is not an auto-draft, `wp_get_latest_revision_id_and_total_count()`;
  `count > 1` → the Publish box line (`post_submit_meta_box`, `revisions_count`, `revision_id`)
  and the `revisionsdiv` meta box.
- `wp_get_latest_revision_id_and_total_count`: all `revision`/`inherit` children, newest by
  `post_date DESC, ID DESC`; count includes autosaves.
- `post-template.php:wp_list_post_revisions` → `wp_post_revision_title_expanded`: date format
  `F j, Y @ H:i:s` from `post_modified`, "time ago" from `post_modified_gmt`
  (`human_time_diff`), `[Autosave]` suffix; `[Current Revision]` is never shown in this list
  (every row is a revision).

## What the database shows
Read only: `wp_posts` rows `post_type = 'revision'`, `post_parent = <post>`.

## Anti-patterns
- The box is hidden by default and its count lives in another box: kept (familiar), nothing
  worse than that.

## What Vantage already does
- Counting and listing rows of an entity filtered by `post_parent`: `useCount`, `useCollection`
  with `.where()` and `.sort()`; nothing to build.
- Live: the list re-reads (query table, every 10 s) and our own saves arrive at once.

## Our design
- **Query table `admin_revision`** (`table/admin_revision.yaml`, datasource `wp`, read only,
  `id_column: ID`): `wp_posts` where `post_type = 'revision'`. Columns: `ID`, `post_parent`,
  `post_author`, `author_name` (display name, '' when the user is gone), `post_title`,
  `post_content`, `post_excerpt`, `post_date`, `post_modified` (text `%Y-%m-%d %H:%i:%s`, as
  `admin_post`), `post_modified_gmt` (text), `is_autosave` (int: `post_name LIKE
  CONCAT(post_parent, '-autosave%')`), `is_current` (int, see compare-screen.md),
  `parent_title`, `parent_type`, `parent_status`, `parent_modified_gmt`.
- **API entity `revisions`** in `api/admin.yaml` over `admin_revision`, `deny` all writes,
  `columns` as above, `filter: [post_parent, ID, is_autosave]`, `default_sort: -post_date`,
  `sortable: [post_date, ID]` (sort `-post_date, -ID`).
- **Editor (web)**: in the Publish box, `useCount(revisions where post_parent = id)`; when > 1
  and status ≠ auto-draft, the line "Revisions: N" + Browse → `/revisions/<latest ID>`. The
  Revisions box component `RevisionsBox` lists them as above (avatar = the initials avatar of
  the admin shell, per the "no Gravatar" decision). Relative time with the shell's
  `timeAgo` helper ("2 mins ago" wording as WordPress's `human_time_diff`: "N secs/mins/hours/
  days/weeks/months/years").
- The box id `revisionsdiv` is one of the editor's Screen Options boxes (chunk 01 owns the
  mechanism and the default hidden list, which includes `revisionsdiv`).

## How it is checked
Display only, no scenario: `run_data_script` on `admin_revision` for a post with two saves
returns 2 rows newest first with `is_autosave 0`; side by side with the reference's classic
screen is not possible (block editor), so compare the count with the block editor's "Revisions
(N)" in the post sidebar.
