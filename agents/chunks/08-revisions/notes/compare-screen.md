# Compare Revisions screen (slider, compare two, restore)

## What the user sees
`/wp-admin/revision.php?revision=45` (ours: `/revisions/45`, and `/revisions/45?from=44` for two):
- Title "Compare Revisions of “<post title>”", the title linking to the editor; under it
  "← Go to editor". Browser title "Revisions". The admin menu keeps Posts (or Pages) selected.
- A checkbox "Compare any two revisions" (right).
- Previous / Next buttons and a slider with one tick per revision, oldest left. Hovering a tick
  shows a tooltip card (avatar, author, time ago, date).
- Two cards: **From:** and **To:**, each `<avatar> Revision by <name>` (or "Current Revision by",
  "Autosave by"), `<N mins ago>` and `(8 Dec 2026 @ 02:53)`. The To card has the primary button
  **Restore This Revision** (or **Restore This Autosave**), disabled when To is the current
  revision or someone else holds the post's lock.
- The diff: one section per field that differs, headed Title, Content, Excerpt; Title is always
  shown, side by side, even when equal. Each section is a two-column table "Removed" | "Added",
  changed lines with the deleted/added words highlighted; unchanged lines shown on both sides.
  An empty title shows "(no title)".
- With "Compare any two revisions" the slider gets two handles; the URL keeps `from` and `to`.
- Help tab text is WordPress's; we don't copy it.
- After restore: back in the editor with the notice "Post restored to revision from
  December 8, 2026 @ 02:53:25." ("Page restored …" for pages).

## What the original's code does
- `wp-admin/revision.php`: `revision` (or `to`), `from`, `action=restore`. View requires
  `read_post` on the revision and `edit_post` on the parent; when revisions are disabled only
  autosaves can be viewed/restored. Restore refused silently (redirect) when the post is locked
  (`wp_check_post_lock`).
- `includes/revision.php:wp_prepare_revisions_for_js`: all revisions ASC (`post_date, ID`),
  each with author, `date` "M j, Y @ H:i", `dateShort` "j M Y @ H:i", `timeAgo`, `autosave`,
  `current`, `restoreUrl`. **Current** = not an autosave and `post_modified_gmt` equal to the
  post's `post_modified_gmt`; with several, the highest ID. When none matches, the last
  non-autosave revision is current. With exactly one revision, the post itself is appended as
  the current entry (restore off). Initial `from` = the revision just before `to`, or 0 (nothing:
  the whole text is "added").
- `wp_get_revision_ui_diff`: for each of Title/Content/Excerpt, `wp_text_diff(from, to,
  show_split_view, "Removed", "Added")`; from/to swapped when from is newer; Title always
  rendered side by side when equal. `wp_text_diff` normalizes whitespace, splits into lines,
  uses Text_Diff with word-level inline changes.
- `wp_restore_post_revision`: `wp_update_post` with the three fields from the revision (the
  post's other columns untouched; dates updated as any update), then `_edit_last` = current
  user; the update makes a new revision (the content changed).

## What the database shows
`wp_restore_post_revision(44)` on "Test 08 revisions": post 43 got content "Second body",
excerpt '' (both from 44), `post_modified` now; postmeta `_edit_last = 1` added; a new revision 55
equal to 44's fields. Nothing else.

## Anti-patterns
- Restore through a GET link with a nonce: ours is an action call.
- Restore silently does nothing when the post is locked: ours refuses with the reason.
- The diff is computed on the server per slider position (an Ajax call per pair): ours diffs in
  the browser from rows it already has (no round trip per tick).

## What Vantage already does
- Reading the revisions: entity `revisions` (revisions-box.md); nothing to build.
- Refusals reach the page whole through `fail()`; nothing to build.
- Restoring several rows in one transaction: `atomic: true`.

## Our design
- **`admin_revision.is_current`** (SQL in the query table): 1 for the revision whose ID equals
  `COALESCE((SELECT MAX(r.ID) FROM wp_posts r WHERE r.post_parent = p.ID AND
  r.post_type = 'revision' AND r.post_name NOT LIKE CONCAT(p.ID, '-autosave%') AND
  r.post_modified_gmt = p.post_modified_gmt), (latest non-autosave revision by post_date, ID))`
  where `p` is the parent.
- **Screen `/revisions/:id`** (`web/admin/src/pages/Revisions.tsx`): reads the revision (to get
  `post_parent`), then all `revisions` of that parent ASC, and the parent post (title, type,
  `post_modified_gmt`, its lock from post-lock.md). Builds the slider, cards and diff as above.
  When the list has one revision, append the post itself as current (restore disabled). The
  diff is client-side (an npm line/word diff package, e.g. `diff`), split view, fields Title,
  Content, Excerpt, shown as source text (escaped, never rendered HTML). URL kept in sync:
  `/revisions/<to>` or `/revisions/<to>?from=<from>` in two-handle mode.
- **Action `revision_restore`** (`action/revision_restore.yaml`, `kind: script`, `atomic: true`,
  label "Restore This Revision", params `revision_id: int`, returns
  `#{ post_id: int, post_type: string, restored_from: string }` where `restored_from` is the
  revision's `post_modified` text, for the notice). Body:
  - administrators and editors only (as 01's actions) until chunk 05;
  - the revision must exist with `post_type = 'revision'`, else `fail("Invalid revision.")`;
    its parent must exist, else `fail("Invalid post.")`;
  - lock: when `_edit_lock` of the parent is held by another user within the window,
    `fail("<name> is currently editing this post.")` ("page" for pages) — `wp::lock_holder`;
  - when `revisions_to_keep() == 0` and the revision is not an autosave,
    `fail("Revisions are disabled.")`;
  - `wp::write_post(db, parent_id, #{ post_title, post_content, post_excerpt } from the
    revision, ctx)` with `ctx.user_id = session.user_id`, `update_modified: true` (chunk 01's
    common save: `post_modified(_gmt)` now, `_edit_last` = the user; status, slug, dates and
    terms stay as they are because nothing else is passed). For `wp_navigation` and
    `wp_global_styles` parents (not posts) patch the three fields and `post_modified(_gmt)`
    directly instead, then upsert `_edit_last` (WordPress writes it on every restore);
  - `footnotes` meta: delete the parent's, copy the revision's (wp_restore_post_revision_meta);
  - `wp::save_revision(db, parent_id, session.user_id)`.
- The editor shows the notice "Post restored to revision from <F j, Y @ H:i:s>." from the
  action's answer (route state, not a URL `message=5`).

## How it is checked
- Scenario `tests/scenarios/08-revisions.yaml`, scenario `restore` (fields copied, new revision,
  `_edit_last`), what-ifs `restore-locked` and `restore-bad-id`.
- Display: open `/revisions/<id>` next to `/wp-admin/revision.php?revision=<id>` for the same
  post; the same ticks, From/To and Removed/Added lines.
