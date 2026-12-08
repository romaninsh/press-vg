# Save rules for posts (every action that writes a post)

The rules WordPress applies inside `wp_insert_post` / `wp_update_post` and their hooks, which
every save of ours must repeat so the rows open in WordPress exactly as its own saves leave
them. Used by: post_new, post_save, post_quick_edit, post_bulk_edit, quick_draft, post_trash,
post_restore, post_delete, posts_empty_trash, post_publish_due, term_delete.

## What the user sees
Nothing directly: slugs that get `-2`, dates that show in the site's time zone, a post with no
category landing in "Uncategorized", category counts on the Categories screen, the Sticky view.

## What the original's code does
- `wp-includes/post.php:wp_insert_post` (4598) and `wp_update_post` (5327):
  - Defaults: `post_author` = current user, `post_status` draft, `comment_status` /
    `ping_status` from the options `default_comment_status` / `default_ping_status` on a new
    row, `closed` when an update leaves them empty; `post_password` cleared for private posts;
    `to_ping`, `pinged`, `post_content_filtered`, `post_excerpt`, `post_mime_type` are `''`
    (all `NOT NULL` without a default in `wp_posts`).
  - Slug (`post_name`): when empty and the status is not draft/pending/auto-draft,
    `sanitize_title(post_title)`; when given, `sanitize_title(post_name)`; then
    `wp_unique_post_slug` (5560). Drafts, pending and auto-drafts are never made unique and
    may keep an empty slug.
  - `wp_unique_post_slug` for type `post` (not hierarchical): taken when another row of the
    same `post_type` (any status, `ID != this`) has that `post_name`; also when the slug is a
    feed name (`feed`, `rdf`, `rss`, `rss2`, `atom`) or `embed`; also a number that could be a
    date archive under the permalink structure (`permalink_structure` starting with
    `%postname%`, or `%postname%` right after `%year%` with a value < 13, or after
    `%monthnum%` with a value < 32). Then `-2`, `-3`, … until free, the base cut to
    `200 - (len(suffix)+1)` bytes and trailing `-` removed (`_truncate_post_slug`).
    Pages (chunk 02) are unique per `post_parent` and among attachments; attachments across all
    types (chunk 03). The lib function takes `post_type` and `post_parent` so 02 and 03 extend it.
  - Before making the slug unique, when the new status isn't `trash`: any **trashed** post of
    any type whose `post_name` equals the wanted slug gives it up
    (`wp_add_trashed_suffix_to_post_name_for_trashed_posts`, 8587): its `post_name` becomes
    `<slug cut to 191>__trashed` and a `_wp_desired_post_slug` meta row keeps the old slug.
  - Dates (`wp_resolve_post_date` 5520, `wp_update_post` 5356): a draft, pending or auto-draft
    whose `post_date_gmt` is `0000-00-00 00:00:00` and whose save didn't set a date gets
    `post_date` = now (site time) on every save: its date "floats". For `draft`, `pending`,
    `auto-draft` the GMT stays `0000-00-00 00:00:00`; for every other status
    `post_date_gmt = get_gmt_from_date(post_date)`. An explicit date sets both.
  - `post_modified` / `post_modified_gmt` = now on every update; on an insert they copy
    `post_date` / `post_date_gmt` (observed: the auto-draft row has modified = date, modified
    GMT zero).
  - Status flip: `publish` with a GMT date at least 60 s in the future becomes `future`;
    `future` with a GMT date less than 60 s ahead becomes `publish`.
  - Categories: a `post` that isn't an auto-draft always has at least one category; none given
    → `[default_category]` (`wp_set_post_categories` 5854).
  - Tags by name: an existing tag (same slug as `sanitize_title(name)`, or same name) is reused,
    a new one created (`wp_set_object_terms`). `term_order` 0.
  - Term counts: `_update_post_term_count` (taxonomy.php 4193) sets
    `wp_term_taxonomy.count` = number of related rows with `post_status = 'publish'` and
    `post_type = 'post'`, for every term added, removed, or of a post whose status changed
    (`_update_term_count_on_transition_post_status`).
  - `guid`: on insert only, `get_permalink(ID)`, which for a new row is
    `<home option>/?p=<ID>` whatever the permalink structure (observed:
    `http://localhost:8080/?p=47`). `_transition_post_status` fills an empty guid the same way
    when a post is first published. The guid never changes afterwards.
  - `edit_post` (wp-admin/includes/post.php 269) writes `_edit_last` = current user id (one meta
    row, updated in place) on every editor, Quick Edit and Bulk Edit save.
  - `post_updated` hooks: `wp_check_for_changed_slugs` (7575) adds `_wp_old_slug` = the old
    slug when a **published** post's slug changes (once per old slug; removes the new slug from
    the list if it was an old one); `wp_check_for_changed_dates` (7620) adds `_wp_old_date`
    (`Y-m-d` of the old `post_date`) when a published post's date moves to another day.
  - Sticky: `stick_post` / `unstick_post` (3348, 3385) keep the option `sticky_posts` as a
    PHP-serialized list of ints, re-indexed (`a:2:{i:0;i:11;i:1;i:49;}`), each id once.
- Time: `current_time('mysql')` and `get_gmt_from_date` use `timezone_string` (a named zone,
  DST-aware) when set, else `gmt_offset` (hours, may be fractional, e.g. `5.5`).

## What the database shows
Observed with WordPress's own functions (posts 47, 49, 51, 53, see questions.md "Test records"):
- Add New: `post_status auto-draft`, title `Auto Draft`, `post_name ''`, `post_date` now,
  `post_date_gmt 0000-00-00 00:00:00`, `post_modified` = `post_date`,
  `post_modified_gmt` zero, `comment_status open`, `ping_status open`, guid
  `http://localhost:8080/?p=47`, no meta, no terms.
- Publish with no category and tags "Test01 tag, city break": `post_name test-01-publish-me`,
  dates set, category Uncategorized (count 3 → 4), existing tag reused (count +1), new tag
  created (count 1), meta `_edit_last 1` (+ `_pingme`, `_encloseme`, `_edit_lock`, a
  `revision` row: not ours, see below).
- Same title again: `test-01-publish-me-2`; sticky: `sticky_posts` `a:1:{i:0;i:11;}` →
  `a:2:{i:0;i:11;i:1;i:49;}`. A save without `ping_status` stores `closed`.
- Schedule for 2027-03-05 09:30 with password: `post_status future`, both dates
  `2027-03-05 09:30:00` (offset 0), `post_modified` now, password stored; WordPress also adds a
  `publish_future_post` event to the `cron` option (not ours: scheduled-publish.md).
- Save Draft: `post_name ''`, `post_date_gmt` zero, `post_date` = now.

## Anti-patterns
- WordPress keeps term counts as a stored copy updated by hooks. We keep writing the stored
  count (WordPress and the public site read it), recounted from the relationships in the same
  action, never incremented.
- Revisions on every save (`wp_save_post_revision`), `_edit_lock` and `_pingme`/`_encloseme`
  are written by WordPress's hooks. Revisions and locks are chunk 08; pings are left out
  (chunks.md "Around the request"), so we never write `_pingme`, `_encloseme`, `_trackbackme`
  or the `cron` option. Rows without them open fine in WordPress.
- WordPress renames an empty-slug post to `__trashed` when trashing it and keeps an empty
  `_wp_desired_post_slug` row; we leave an empty slug empty (notes/trash.md).

## What Vantage already does
- Transactions: every writing action is `kind: script` with `atomic: true`; nothing to build.
- Refusing a bad row for every caller: a `validate` hook on `post` (below).
- Reading options, terms, posts: plain tables `option`, `term`, `term_taxonomy`,
  `term_relationship`, `post`, `postmeta` already exist; nothing to build.
- Time zones: Rhai has none (UTC only). MySQL has `CONVERT_TZ` with named zones (the zone
  tables are loaded in our MySQL: `CONVERT_TZ('2026-07-01 12:00:00','UTC','Europe/London')`
  gives 13:00). So a query table converts for named zones; offsets are plain Rhai.

## Our design

### Dates are text
Every WordPress date is a local or GMT wall time without a zone. We handle them as text
`YYYY-MM-DD HH:MM:SS` everywhere (lib, actions, API, fixtures), and the zero date as the text
`0000-00-00 00:00:00`. The implementer makes the `post` table's four date columns round-trip
that text (try `type: string` on `post_date`, `post_date_gmt`, `post_modified`,
`post_modified_gmt`; check with `run_data_script` that a read gives `2026-12-08 02:54:33` and a
zero date reads back as `0000-00-00 00:00:00`). See questions.md D1: our MySQL session refuses
zero dates (`NO_ZERO_DATE` + strict mode), so drafts can't be written until that is solved.

### Query table `site_clock` (new, `table/site_clock.yaml`)
One row, id `1`, for named time zones only. `args`: `local` (a local wall time, optional),
`gmt` (optional). Columns (all text `YYYY-MM-DD HH:MM:SS`):
`zone` (the `timezone_string` option), `now_local` (`CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', zone)`),
`now_gmt` (`UTC_TIMESTAMP()`), `local_as_gmt` (`CONVERT_TZ(<local>, zone, '+00:00')`),
`gmt_as_local` (`CONVERT_TZ(<gmt>, '+00:00', zone)`). `CONVERT_TZ` gives NULL when the zone
tables aren't loaded; the lib then falls back to `gmt_offset` and the action logs it.

### `lib/wp.rhai` additions (binding names; prototype functions stay)
Convention: helpers have no `table()`, so each action builds one map of handles and passes it in:
`let db = #{ post: table("post"), meta: table("postmeta"), rel: table("term_relationship"), tax: table("term_taxonomy"), term: table("term"), option: table("option"), comment: table("comment"), commentmeta: table("commentmeta"), usermeta: table("usermeta") };`
Helpers copy a handle before narrowing it (`let q = db.post; q.where(...)`), as the prototype does.

| function | does |
|---|---|
| `can_edit_posts(is_desktop, role)` | `true` for the desktop, `administrator`, `editor`. Every post/term action starts with `if !wp::can_edit_posts(session.is_desktop(), session.role) { fail("Sorry, you are not allowed to edit posts."); }` (replaces the three inline copies) |
| `option(db, name, default)` | the option's value as text, `default` when missing |
| `zero_date()` / `is_zero_date(v)` | `"0000-00-00 00:00:00"` / `v == ()` or text starting `0000-00-00` |
| `fmt(dt)` | a Rhai datetime as `YYYY-MM-DD HH:MM:SS` |
| `site_tz(db)` | `#{ zone: <timezone_string>, offset_minutes: round(gmt_offset * 60) }` |
| `now_gmt()` | `fmt(now())` |
| `now_local(tz, clock)` | `zone == ""`: `fmt(now().add_minutes(offset_minutes))`; else `clock.first().now_local` (`clock` = `table("site_clock")`), falling back to the offset |
| `local_to_gmt(local, tz, clock)` | `zone == ""`: `local` minus the offset; else `clock.first().local_as_gmt` (`clock` = `table("site_clock", #{ local: local })`) |
| `gmt_to_local(gmt, tz, clock)` | the reverse |
| `slugify(text)` | `sanitize_title` for saving, below |
| `unique_post_slug(db, slug, id, status, post_type, parent)` | `wp_unique_post_slug` as above; returns the slug unchanged for draft/pending/auto-draft; reads `permalink_structure` for the date-archive rule |
| `free_trashed_slug(db, slug, id)` | trashed posts (any type, `ID != id`) with `post_name = slug` get `<slug>__trashed` and a `_wp_desired_post_slug` row |
| `set_post_terms(db, post_id, taxonomy, tt_ids)` | makes the post's relationships of that taxonomy exactly `tt_ids` (deletes the others of that taxonomy only, inserts missing with `term_order` 0); returns every tt id added or removed |
| `tag_ids(db, names)` | splits on `,`, trims, drops empties; per name: an existing `post_tag` whose slug is `slugify(name)` or whose name equals it case-insensitively, else a new one (as `term_insert`); returns tt ids |
| `recount_terms(db, tt_ids)` | the prototype's function, fixed to count only `post_type = 'post'` (WordPress counts object types of the taxonomy; pages and attachments come later) and taking `db` |
| `post_meta(db, post_id, key)` / `set_post_meta(db, post_id, key, value)` / `add_post_meta(…)` / `delete_post_meta(db, post_id, key)` | read the first value; update the first row or insert one; always insert; delete every row with that key |
| `is_sticky(db, id)` / `stick(db, id)` / `unstick(db, id)` | read `sticky_posts` with `php::unserialize` (a missing or broken option is `[]`), add / remove the id, write it back with `php::serialize` as a re-indexed list of ints; no write when nothing changes; insert the option (`autoload` `on`) when missing |
| `write_post(db, id, changes, ctx)` | the common save, below |

### `wp::write_post(db, id, changes, ctx)`
One function every post-saving action calls, so the rules live once. `id` = an existing row
(Add New and Quick Draft insert the row first, below). `changes` = a map of the `wp_posts`
columns the caller wants (only the keys given change) plus `category_ids` (array of tt ids or
`()` = unchanged), `tags` (text of names or `()`), `sticky` (bool or `()`), `date_set` (bool:
the user set the date explicitly). `ctx` = `#{ user_id, tz, clock, update_modified: true }`.
Steps, in this order:
1. Read the stored row (`stored`). New status = `changes.post_status ?? stored.post_status`;
   `auto-draft` becomes `draft` unless the caller passes `auto-draft` itself.
2. Private status clears `post_password`.
3. Dates: if `date_set`, `post_date` = the given local time and, unless the new status is
   draft/pending/auto-draft **and** the stored GMT is zero, `post_date_gmt =
   local_to_gmt(post_date)` (WordPress: an explicit date always gets a GMT, `_wp_translate_postdata`
   line 213). Else, if the stored status is draft/pending/auto-draft and the stored GMT is zero
   (a floating date): `post_date` = now local, and `post_date_gmt` = zero for
   draft/pending/auto-draft, else `local_to_gmt(post_date)`. Else the dates stay.
4. Status flip: `publish` with GMT ≥ now + 60 s → `future`; `future` with GMT < now + 60 s →
   `publish`.
5. Slug: wanted = `changes.post_name` if given (then `slugify`), else stored; empty and the
   status not draft/pending/auto-draft → `slugify(post_title)`. If the status isn't `trash`
   and the slug isn't empty: `free_trashed_slug`. Then `unique_post_slug`.
6. `post_modified` / `post_modified_gmt` = now (local / GMT) when `ctx.update_modified`.
7. Patch `post` with the changed columns only.
8. Terms: categories (`category_ids` given and empty, or the post has none and the status
   isn't auto-draft → `[default_category]`); tags from names. Collect changed tt ids.
9. If the status changed (or step 8 changed terms), recount every tt id of the post plus the
   changed ones.
10. guid: if the stored guid is empty, `<home>/?p=<id>`.
11. Published (new status `publish`) and the slug changed: `_wp_old_slug` rule; published and
    the day of `post_date` changed: `_wp_old_date` rule.
12. `_edit_last` = `ctx.user_id` when `ctx.user_id` is not `()` (the editor, Quick Edit, Bulk
    Edit, Quick Draft pass it; trash, restore and the scheduler don't).
13. Sticky: `true` → `stick`, `false` → `unstick`, `()` → untouched.
Returns `#{ id, post_status, post_name, post_date }`.

### `slugify(text)` = `sanitize_title(text, '', 'save')`
`formatting.php:remove_accents` then `sanitize_title_with_dashes(…, 'save')` (2282):
strip tags; replace accented Latin letters with their base letter (à→a, ç→c, ß→ss, æ→ae,
ø→o, ł→l, œ→oe, þ→th, ð→d; the Latin-1 Supplement and Latin Extended-A blocks; full table in
`remove_accents`); lowercase; non-breaking space, en and em dashes, `/` → `-`; curly quotes,
`©`, `®`, `°`, `…`, `™`, zero-width characters removed; `×` → `x`; HTML entities removed;
`.` → `-`; any other non-ASCII character percent-encoded as lowercase UTF-8 octets (`%e2%82%ac`);
remove everything but `a-z 0-9 % space _ -`; whitespace → `-`; collapse `-`; trim `-`; cut
to 200 bytes. Examples: `Test 01: Publish me` → `test-01-publish-me`;
`Test 01: Child Ünïcode` → `test-01-child-unicode`; `Café & Crème` → `cafe-creme`.

### `post` table hooks (`table/post.yaml`)
- `normalise`: on insert, `()` → `""` for `post_content`, `post_title`, `post_excerpt`,
  `to_ping`, `pinged`, `post_content_filtered`, `post_mime_type`, `post_password`, `guid`;
  `post_password = ""` when `post_status == "private"`.
- `validate`: for `post_type == "post"` and a status outside draft/pending/auto-draft, when
  the slug or status changed (or on insert) and the slug isn't empty: refuse when another
  `post` row has the same `post_name` (`throw "The slug “<slug>” is already used by another post."`).
  The actions never hit it (they make the slug unique first); it guards desktop edits.
  Chunk 02 widens it to pages (per parent).

### Not ours here
Revisions and `_edit_lock`: chunk 08. `_thumbnail_id`: chunk 03. Pages' parent rules: 02.

## How it is checked
tests/scenarios/posts.yaml (scenarios `editor`, `time-zone`), posts-trash.yaml, posts-terms.yaml.
After building: save a post in ours, open it in WordPress's editor and list (title, slug,
categories, date, sticky) and compare `wp_posts`/`wp_postmeta` rows with a WordPress save.
