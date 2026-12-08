# 01 Posts: questions

## Open
None for the user (all taken as defaults below). Items for the coordinator are under
"For the coordinator".

## Answered (default taken)
- D1 (Zero dates, every draft save; save-rules.md "Dates are text"): WordPress writes
  `0000-00-00 00:00:00` into `post_date_gmt` / `post_modified_gmt` of drafts and auto-drafts.
  Our MySQL runs `sql_mode` with `NO_ZERO_DATE`, `NO_ZERO_IN_DATE` and `STRICT_TRANS_TABLES`
  (checked: `@@GLOBAL.sql_mode`, MySQL 8.4.11), and Vantage keeps the server's mode
  (vantage-persistence-mysql: it only adds `PIPES_AS_CONCAT`), so Add New and Save Draft would be
  refused. WordPress avoids it by changing its own session mode (`wpdb::set_sql_mode`).
  Default: (a) the dev MySQL in `composer.yaml` starts with
  `--sql-mode=ONLY_FULL_GROUP_BY,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION`, and (b) a
  FEEDBACK.md entry asks for a per-datasource session `sql_mode` (or "init statements") on
  `type: mysql`, since production WordPress databases usually keep the strict default. Until
  (b) exists, a deployment needs the same server setting. → specced.
- D2 (Dates as text, all chunks): WordPress dates are wall times without a zone; we keep them as
  text `YYYY-MM-DD HH:MM:SS` in lib, actions, API and fixtures, the zero date included, and the
  `post` table's four date columns are typed so that text round-trips (implementer verifies with
  `run_data_script`). Other chunks' fixtures that write `2026-02-01T09:00:00Z` (02's pages.json)
  should switch to `2026-02-01 09:00:00`. → specced.
- D3 (Content HTML, editor.md): WordPress lets admins and editors store any HTML. Ours runs
  `html::sanitize` on `post_content` in `post_save` and `quick_draft`. The implementer checks
  that `<!-- wp:… -->` comments survive (Q4 requires them kept); if they don't, store content
  raw for administrators and editors (WordPress's `unfiltered_html`) and add a FEEDBACK.md
  entry asking for comment-preserving sanitizing. → specced.
- D4 (Stored content shape): the Visual tab saves HTML with `<p>` (as block-editor posts do),
  not the classic editor's paragraphs-as-blank-lines; WordPress and the public site show both.
  Quick Draft stores the text as typed. → specced.
- D5 (Undo after Trash, trash.md): WordPress's Undo restores as a draft (same code as Restore).
  Ours: Undo puts the previous status back (`post_restore` with `previous_status: true`);
  Restore in the Trash gives a draft (the decided 5.6+ behaviour). → specced.
- D6 (Trashing a draft): WordPress stamps its floating date and renames its empty slug to
  `__trashed`. Ours keeps both and writes no empty `_wp_desired_post_slug`. → specced.
- D7 (Add New Category with an existing name, editor.md): WordPress silently does nothing; ours
  ticks the existing category. → specced.
- D8 (Preview and View, editor.md): no autosave in 01 (chunk 08). Preview shows the unsaved
  form in an admin route `/posts/<id>/preview` (passed through `sessionStorage`); View links to
  the public site at `siteUrl` (admin app settings) + the permalink path. → specced.
- D9 (Pings and cron): we write no `_pingme`, `_encloseme`, `_trackbackme` and never touch the
  `cron` option; scheduled publishing is our workflow. → specced.
- D10 (Quick Draft): no auto-draft created on every Dashboard view and no
  `wp_dashboard_quick_press_last_post_id`; the draft is inserted on Save Draft. → specced.
- D11 (Category loops): refused with a message instead of WordPress's silent re-parenting. → specced.
- D12 (Screen Options per page out of 1–999): refused with "Enter a number from 1 to 999."
  instead of ignored. → specced.
- D13 (Scheduler identity): the workflow runs as session fields `user_id 0`, login
  `scheduler`, role `administrator`; it writes no `_edit_last`. → specced.
- D14 (Empty Trash): ours asks for confirmation first; WordPress doesn't. → specced.
- D15 (Landing page): stays `/posts` until chunk 10 builds the full Dashboard. → specced.
- D16 (Post formats): the Format selects in Quick/Bulk Edit and the editor are left out
  (chunks.md "Around the request"). → specced.
- D17 (At a Glance): WordPress's "WordPress 7.1.5 running … theme." line is left out (names
  WordPress). → specced.
- D18 (Action names): `post_save`, `post_quick_edit`, `post_bulk_edit` as chunk 02 assumed; every
  param but the id optional, absent = unchanged; bulk "no change" accepts `""` and `"-1"`. → specced.

## For the coordinator
- FEEDBACK.md entry to add (D1): "`type: mysql` has no way to set the session `sql_mode`;
  WordPress databases need zero dates (`0000-00-00 00:00:00`) in `wp_posts`, refused under the
  MySQL 8 default `NO_ZERO_DATE` + strict mode. Wanted: `mysql: { session: { sql_mode: … } }`
  or init statements on the datasource."
- `composer.yaml` change (D1) is an application file: not made by me.
- Prototype bugs found: `admin_category.parent` is a term_id but `PostList.tsx` builds the tree
  as if it were the row id (tt id) — fixed in the spec by `parent_id`; `wp::recount_terms`
  doesn't filter `post_type = 'post'`; `post_restore` restores the old status (decided: draft);
  `post_trash` doesn't trash comments; `post_delete` leaves revisions, `sticky_posts` and
  attachment parents (all in notes/trash.md).
- Implementer: all the prototype bugs above are fixed (`parent_id` in `admin_category` and the
  web tree, recount filters `post_type = 'post'`, restore to draft / Undo to the old status,
  comments trashed and restored, delete removes revisions, sticky, menu items and moves
  attachments/children to the parent).
- Chunk 04's `trash_post_comments` / `untrash_post_comments` are used by `wp::trash_post` /
  `wp::untrash_post`; chunk 09 should know `wp::delete_post` deletes nav menu items pointing at
  the post.

## Implementer checks (not questions)
- Whether a workflow's `where` is evaluated on every poll (scheduled-publish.md); the fallback
  query table is specced.
- `term_relationship`'s id is an `expr:` column: in scenario tests it isn't computed; inserts by
  actions must still be deletable by `ids()` there. The fixture writes ids as `"11:3"`.
- The fixture `tests/fixtures/posts.json` is hand-written in the shape chunk 02's uses (`id` key
  per record); regenerate with `test_freeze` if the loader wants otherwise.

## Implementer decisions
- I1 Fixture `tests/fixtures/posts.json`: the loader wants each table's own id column name
  (`option_id`, `ID`, `term_taxonomy_id`, `meta_id`, `comment_ID`, `umeta_id`, `term_id`), not
  `id`; renamed. Added `admin_identity` rows 1, 2 and 0 ("scheduler"): a scenario session's
  `user_id` must name an identity row. No `user_pass` anywhere. Chunk 02's `pages.json` has the
  same `id` problem.
- I2 `posts-terms.yaml`: the what-if `duplicate-category` was named on the step that adds
  Travel, so it ran before Travel existed; moved to the next step. `posts-schedule.yaml`: the
  session needed `app: admin`; the due step sets `admin_post_due` rows (I3).
- I3 Scheduled publishing: a workflow `where:` can't call `now()` (FEEDBACK.md), so the spec's
  fallback is used: source `admin_post_due` (query table, `post_date_gmt <= UTC_TIMESTAMP()`),
  action `post_publish_due` with `table: admin_post_due`; the logic is `wp::publish_due`, also a
  row action on the desktop Posts page.
- I4 Dates: `type: string` on the four `post` date columns still reads instants from MySQL;
  an `after_load` hook (`wp::db_date`) turns them into `YYYY-MM-DD HH:MM:SS` / the zero date
  (FEEDBACK.md). Writes send that text.
- I5 D3 resolved: `html::sanitize` strips every HTML comment (block markup, `<!--more-->`), so
  content from administrators and editors is stored unfiltered (`wp::filter_content`, all
  roles that can edit in 01); FEEDBACK.md entry. The admin Preview renders in a sandboxed iframe.
- I6 Undo after trashing a published post adds no `_wp_old_slug` for the `__trashed` name.
- I7 `wp::write_post` follows `wp_check_for_changed_dates`: Bulk-publishing a floating draft
  adds `_wp_old_date` with the draft's old day (WordPress does the same).
- I8 Quick Edit with "Private" unticked on a private post and no status sent → `publish`.
- I9 Most Used tags / categories, Categories and Tags screens read the whole taxonomy and
  search, sort and page it in the browser (the category tree needs the whole set). Fine for
  hundreds of terms; a site with thousands of tags should page on the server (perf phase).
- I10 View links use `siteUrl` from `web/admin/public/config/settings.json` (empty until the
  public site exists: View is greyed out). The permalink line shows the `home` option as text.
- I11 "Schedule" vs "Publish" on the editor's button compares with the browser's clock; the
  server decides the real status with the site clock.
- I12 `term_add` with a slug given explicitly and a name that exists at the same level is
  allowed only when that slug is free (WordPress's rule).
- I13 Desktop: every action is reachable from `page/posts.yaml` (toolbar: Add New Post, Quick
  Draft…, Bulk Edit…, Empty Trash; rows: Save…, Quick Edit…, Move to Trash, Restore, Delete
  Permanently, Publish scheduled post), `page/term_taxonomies.yaml` (Add term…, Edit term…,
  Delete term) and `page/usermeta.yaml` (Screen Options…), through `kind: form` actions
  `*_form.yaml`.
- I14 Not verified live: MCP writes are off in this session, so no save reached MySQL from
  me; every write path is covered by the scenarios (61/61 steps). First live saves (a draft with
  a zero GMT date, a new term relationship) should be watched in the `api:admin` feed.

## Postponed
None.

## Test records (in the original)
Created through WordPress's own functions (PHP in the `wordpress` service), 2026-12-08, all
titled "Test 01: …"; "anything may change" applies, so they stay:
- posts 47 "Test 01: Publish me" (now draft, restored from Trash; comments 38, 39 "Test 01
  comment …"), 49 "Test 01: Publish me" (published, sticky, Technology, tag `bulk-tag`),
  51 "Test 01: Scheduled" (published by `wp_publish_post`, password `secret`, sticky, Technology,
  `bulk-tag`), 53 "Test 01: Just a draft" (trash), 68 "Test 01: In child cat", 69 "Test 01: In two
  cats"; revisions 48, 50, 52, 54 written by WordPress.
- terms: tag 26 "Test01 tag", tag 27 "bulk-tag", category 28 "Test 01: Parent Cat",
  category 30 "Test 01: Parent Cat" (under 28), category 32 "Test 01: Grandchild" (under 28),
  tag 31 "Test 01: Parent Cat"; category 29 "Test 01: Child Ünïcode" was created and deleted.
- `sticky_posts` now `a:3:{i:0;i:11;i:1;i:49;i:2;i:51;}`.
- usermeta of demo: `edit_post_per_page` = 7, `manageedit-postcolumnshidden` = tags, comments
  (set through the screen; set them back in Screen Options if they get in the way).
