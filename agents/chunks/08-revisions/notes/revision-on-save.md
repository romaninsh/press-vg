# A revision row on every content change (and the revisions limit)

## What the user sees
Nothing directly. Every Save Draft / Publish / Update / Quick Edit that changes the title, content
or excerpt adds one entry to the post's revisions (Revisions box, "Revisions: N" in the Publish
box, the compare screen). Saves that change only status, date, author, categories, tags, slug,
sticky or comment settings add none.

## What the original's code does
- `wp-includes/default-filters.php`: `wp_after_insert_post` → `wp_save_post_revision_on_insert`
  (only when `$update` is true, i.e. the row already existed). So creating a row (an auto-draft,
  a REST create, `wp_insert_post` of a new draft) makes no revision; the first update does.
- `revision.php:wp_save_post_revision($post_id)`, in order:
  1. returns when `DOING_AUTOSAVE` (an autosave of one's own draft never makes a revision);
  2. the post type must support `revisions`: `post`, `page`, `wp_block`, `wp_template`,
     `wp_template_part`, `wp_global_styles`, `wp_navigation` (`post.php:create_initial_post_types`).
     Attachments, `nav_menu_item`, revisions themselves: no;
  3. `post_status = 'auto-draft'` → none;
  4. `wp_revisions_to_keep()` = 0 → none. It is `WP_POST_REVISIONS` (not defined in the
     reference's `wp-config.php`, so `true` = -1 = unlimited);
  5. the latest revision that is not an autosave (`post_name` contains `<id>-revision`, order
     `post_date DESC, ID DESC`) is compared field by field with `normalize_whitespace()` (trim;
     `\r` → `\n`; runs of `\n` → one `\n`; runs of spaces/tabs → one space) over
     `_wp_post_revision_fields()` = `post_title`, `post_content`, `post_excerpt`, plus the
     revisioned meta keys (`wp_check_revisioned_meta_fields_have_changed`; in core only
     `footnotes`, registered by `blocks/footnotes.php`). No change → none. No previous revision →
     always save;
  6. `_wp_put_post_revision()` inserts the row (`_wp_post_revision_data`), then
     `wp_save_revisioned_meta_fields` copies `footnotes` meta onto it;
  7. when the limit is positive: all revisions ASC, `delete = count − keep`, the oldest `delete`
     ones are deleted except those whose name contains `autosave` (they are skipped, not
     replaced, so with autosaves present fewer than `delete` are removed).
- `_wp_post_revision_data`: copies the three fields; `post_parent = ID`, `post_status = 'inherit'`,
  `post_type = 'revision'`, `post_name = "<ID>-revision-v1"` (autosave: `"<ID>-autosave-v1"`),
  `post_date = parent.post_modified`, `post_date_gmt = parent.post_modified_gmt`.
  `wp_insert_post` fills the rest: `post_author` = current user, `post_modified(_gmt)` =
  `post_date(_gmt)` (an insert), `comment_status`/`ping_status` = `closed` (not a `post`),
  `guid` = `<home>/?p=<new ID>`, other columns empty / 0.

## What the database shows
Test post "Test 08 revisions" (created as a draft through `wp_insert_post`, then updated):

| step | revision rows added |
|---|---|
| insert as draft, content "First body" | none |
| update content → "Second body" | 44 `43-revision-v1`, content "Second body", excerpt '' |
| update with the same content | none |
| status draft → publish only | none |
| excerpt "An excerpt" | 45, excerpt "An excerpt" |
| `wp_restore_post_revision(44)` | 55 (the restored content is a change) and `_edit_last = 1` on the post |

Every revision row: `post_author 1`, `post_status inherit`, `post_type revision`,
`post_parent 43`, `comment_status closed`, `ping_status closed`,
`guid http://localhost:8080/?p=44`, `post_date = post_date_gmt = post_modified = post_modified_gmt`
= the parent's `post_modified` (here UTC, `gmt_offset` 0), `menu_order 0`, other text columns ''.
A REST update of a `wp_navigation` post (Test 09 menu) and of the `wp_global_styles` post (id 6)
each added a `<id>-revision-v1` row the same way. The 01 analyst's test posts (47, 49, 51, 53)
show the classic flow: auto-draft → first save → one revision.

## Anti-patterns
- Revisions are written by a hook on every `wp_insert_post` caller, including plugins and
  imports: an invisible side effect. Ours is one explicit helper every save action calls; a
  scenario proves each action calls it.
- The limit counts autosaves but never deletes them, so a post can keep more rows than the
  limit says. Kept as is (users don't see the difference; matching rows keeps both apps agreeing).

## What Vantage already does
- Writing several rows in one transaction: `atomic: true` on the calling save action; nothing to
  build.
- Desktop review: the existing `post` binder (revision rows have `post_type = revision`,
  `parent`, `children`) and `postmeta`; nothing to build.
- Scenario tests on an in-memory copy: `test_run`; nothing to build.

## Our design
- **Constants** in `lib/wp.rhai` (WordPress's `wp-config.php` constants, one place):
  `fn revisions_to_keep() { -1 }` (−1 unlimited, 0 off, N keep N), `fn empty_trash_days() { 30 }`,
  `fn auto_draft_days() { 7 }`, `fn autosave_interval() { 60 }`, `fn lock_window() { 150 }`.
- **`wp::normalize_ws(s)`**: WordPress's `normalize_whitespace` (trim; CR → LF; collapse LF runs;
  collapse space/tab runs to one space). Char loop, no regex needed.
- **`wp::save_revision(db, post_id, user_id)`** in `lib/wp.rhai`. `db` is chunk 01's handle
  map (save-rules.md: `post`, `meta` = postmeta, `rel`, `tax`, `term`, `option`, `comment`,
  `commentmeta`, `usermeta`), to which this chunk adds `user: table("user")` (the lock needs
  user names). Steps 1–7 above, exactly:
  - revisionable types: `post`, `page`, `wp_navigation`, `wp_global_styles`, `wp_block`,
    `wp_template`, `wp_template_part`;
  - skip `auto-draft`, skip when `revisions_to_keep() == 0`;
  - compare with the latest non-autosave revision (`post_name` starts with `"<id>-revision"`,
    order `-post_date`, `-ID`) using `normalize_ws` on `post_title`, `post_content`,
    `post_excerpt`, and the `footnotes` meta value(s) (equal as lists);
  - insert into `post`: `post_author` user_id, `post_date`/`post_date_gmt` = parent's
    `post_modified`/`post_modified_gmt`, `post_modified`/`post_modified_gmt` the same values,
    `post_title`/`post_content`/`post_excerpt` copied, `post_status "inherit"`,
    `post_type "revision"`, `post_name "<id>-revision-v1"`, `post_parent id`,
    `comment_status "closed"`, `ping_status "closed"`, `post_password ""`, `to_ping ""`,
    `pinged ""`, `post_content_filtered ""`, `post_mime_type ""`, `menu_order 0`,
    `comment_count 0`, `guid ""`; then patch `guid` to `<home option>/?p=<new id>` (the same
    rule as 01's inserts; reuse 01's guid helper if it has one);
  - copy each `footnotes` postmeta row of the post onto the revision;
  - limit: when `keep > 0`, `wp::prune_revisions(db, post_id, keep)`: list revisions of the post
    ordered `post_date, ID` ascending, `n = count − keep`; walk the first `n`, skip names
    containing `autosave`, delete the others with `wp::delete_revision(db, rid)` (the row and its
    postmeta). A separate function so the scenario can call it with a small `keep`;
  - returns the new revision id, or `()` when skipped.
- **Who calls it** (binding for every implementer): every action that *updates* an existing
  `post`, `page`, `wp_navigation` or `wp_global_styles` row calls `wp::save_revision` after its
  own writes, inside the same atomic run, with `session.user_id` (the desktop's session has
  `user_id 1`). Today that is 01's save/publish/quick edit/bulk edit, 02's page saves,
  `revision_restore` (below), 09's `navigation_save`, 11's `styles_apply`. Bulk edit, trash and
  restore-from-trash call it too: it finds no change and writes nothing, as in WordPress.
  Actions that *insert* a row (auto-draft on Add New, 09's `navigation_create`) don't.
  The autosave of one's own draft doesn't (autosave.md).
- **`wp::delete_revision(db, rid)`**: deletes the revision's postmeta rows and the row
  (`wp_delete_post_revision` → `wp_delete_post`; a revision has no comments or terms).

## How it is checked
- Scenario `tests/scenarios/08-revisions.yaml`, scenarios `saving` and `limit` (they call
  `wp::save_revision` from a `do:` block, as the save actions do; 01's own scenario must assert
  one revision after its first Update).
- Live: save a post twice in our editor, then open it in the reference WordPress: Revisions
  sidebar shows the same count, and `/wp-admin/revision.php?revision=<id>` opens.
