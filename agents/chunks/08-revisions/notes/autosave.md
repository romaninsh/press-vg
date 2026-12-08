# Autosave (server autosave, newer-autosave notice, browser backup)

## What the user sees
In the editor, while typing:
- Every 60 seconds, when the title, content or excerpt changed since the last save, the
  status line under the editor says "Draft saved at 3:04:12 pm." (time format `g:i:s a`). On
  failure: "Error while saving." (or the refusal).
- Next to it: "Last edited by demo on December 8, 2026 at 2:54 am" (`_edit_last` user,
  `post_modified`), or "Last edited on …" when `_edit_last` is unknown. Not on auto-drafts.
- When a newer autosave exists and differs: a notice at the top, "There is an autosave of this
  post that is more recent than the version below. View the autosave", linking to the compare
  screen of that autosave (where "Restore This Autosave" is).
- Browser backup: if the browser holds an unsaved copy of this post that differs from the
  loaded version (e.g. the tab crashed), the dismissible notice "The backup of this post in
  your browser is different from the version below." with the button "Restore the backup" and
  the help line "This will replace the current editor content with the last backup version.
  You can use undo and redo in the editor to get the old content back or to return to the
  restored version."

## What the original's code does
- `wp-admin/includes/post.php:wp_autosave($post_data)` (via `misc.php:heartbeat_autosave`,
  every `AUTOSAVE_INTERVAL` = 60 s): defines `DOING_AUTOSAVE`; `auto-draft` → the save becomes
  `draft`. If the post is **not locked by someone else**, **the current user is its author** and
  it is `auto-draft` or `draft`: `edit_post()` overwrites the post itself (no revision, because
  of `DOING_AUTOSAVE`; `_edit_last` and `_edit_lock` set). Otherwise `wp_create_post_autosave()`.
- `wp_create_post_autosave`: one autosave per user per post, found by
  `wp_get_post_autosave($post_id, $user)` (`post_name = "<id>-autosave-v1"`, author = user,
  newest by date). Existing → overwrite it (`ID` kept, author = user); but if its fields
  (normalized) equal the post's, delete it and return 0. None → `_wp_put_post_revision(…, true)`
  (no equality check on create).
- An autosave row: like a revision (revision-on-save.md) with `post_name "<id>-autosave-v1"`;
  its `post_date`, `post_date_gmt`, `post_modified`, `post_modified_gmt` are all **now** (the
  posted data has no `post_modified`, so the date falls back to the current time), on create and
  on every overwrite.
- `edit-form-advanced.php`: for a non-auto-draft post, `wp_get_post_autosave($post_id)` (any
  user's newest); if its `post_modified_gmt` > the post's and any of title/content/excerpt
  differs (normalized) → the notice; if it is newer but equal, the autosave row is **deleted
  while rendering the page**.
- `post_preview()` (Preview button): own draft → save the draft; otherwise make/overwrite the
  autosave and preview it (chunk 01's Preview uses this).
- `js/autosave.js`: a `sessionStorage` copy per blog (`wp-autosave-<blog_id>`), keyed by post,
  written as the user types, compared on load; the `wp-saving-post` cookie marks a submit in
  progress so the copy is dropped after a successful save.

## What the database shows
On published "Test 08 revisions" (43): first autosave inserted row 46/82 `43-autosave-v1`,
`post_author 1`, dates = now; a second autosave 2 s later overwrote the same row (same ID,
new content, all four dates moved). Autosaving the post's own content deleted the row and
returned 0. On the user's own draft "Test 08 draft autosave" (56): the autosave changed the
draft itself (content "v2 by autosave"), added `_edit_last = 1` and `_edit_lock`, no revision.
Opening the block editor on 43 deleted an older equal autosave (the delete-on-read above).

## Anti-patterns
- Deleting the stale autosave while rendering the edit screen (a write on read): ours never
  writes on read. An equal autosave simply shows no notice; it is overwritten or deleted by the
  user's next autosave, and stays listed as "[Autosave]" in the Revisions box as WordPress
  shows older autosaves anyway.
- A 15–60 s heartbeat polling the server for everything: ours sends an autosave only when the
  text changed and the interval passed.

## What Vantage already does
- The action call from the page, refusals with `fail()`; nothing to build.
- Reading the newest autosave: entity `revisions` filtered `post_parent`, `is_autosave = 1`.

## Our design
- **Action `post_autosave`** (`action/post_autosave.yaml`, `kind: script`, `atomic: true`,
  label "Autosave", params `post_id: int`, `post_title: string`, `post_content: string`,
  `post_excerpt: string`; returns `#{ kind: string, id: int }`, kind `draft` | `autosave` |
  `none`). Body:
  - administrators and editors only (until 05); post must exist, not `trash`
    (`fail("You cannot edit this item because it is in the Trash. Please restore it and try again.")`),
    and of type `post` or `page`;
  - **own draft**: `post_status` in `auto-draft`, `draft`, `post_author == session.user_id`,
    and `wp::lock_holder` is nobody else → chunk 01's common save
    `wp::write_post(db, id, #{ post_title, post_content, post_excerpt }, ctx)` with
    `ctx.user_id = session.user_id` and `update_modified: true` (it turns `auto-draft` into
    `draft`, gives an auto-draft post the default category, writes `post_modified(_gmt)` and
    `_edit_last`), then `wp::set_lock`, and **no** `wp::save_revision` (WordPress's
    `DOING_AUTOSAVE`). Returns `kind: "draft"`;
  - **otherwise**: `wp::upsert_autosave(db, post_id, fields, session.user_id)`:
    existing autosave of this user (`post_parent = id`, `post_name = "<id>-autosave-v1"`,
    `post_author = user`, newest by `post_date`, `ID`): when the three fields equal the post's
    under `normalize_ws` → delete it (`wp::delete_revision`) and return `kind "none"`, id 0;
    else patch the fields and set `post_date`, `post_date_gmt`, `post_modified`,
    `post_modified_gmt` to now (local and GMT via `wp::modified_now`). None → insert a row as
    revision-on-save.md with `post_name "<id>-autosave-v1"`, all four dates = now, then the
    guid. Returns `kind "autosave"` and its id.
- **Editor (web)**: a 60 s interval timer runs while the editor is open and only fires the
  action when the fields differ from the last saved/autosaved snapshot (this is a save, not a
  screen refresh). On answer, the status line "Draft saved at <g:i:s a>." (site time).
  Preview (chunk 01) calls `post_autosave` first for a non-draft or someone else's draft.
- **Newer-autosave notice (web)**: on load of a non-auto-draft post, read the newest
  `revisions` row with `is_autosave = 1` (any author); show the notice when its
  `post_modified_gmt` > the post's and a normalized field differs (same normalization as
  `wp::normalize_ws`, in `web/admin/src/lib/normalize.ts`). "View the autosave" →
  `/revisions/<autosave id>`.
- **"Last edited by"**: the editor needs `_edit_last` → add `edit_last_name` (display name of
  the `_edit_last` user, '' when none) to chunk 01's editor entity (or `admin_post`); text as
  above with the site's `date_format` and `time_format`.
- **Browser backup**: `sessionStorage` key `press-autosave-<post id>` holding title, content,
  excerpt and the time, written on change (debounced 1 s), removed after a successful save or
  autosave answer; on load, if present and different from the loaded post (normalized), the
  notice and "Restore the backup" (replaces the editor fields; editor undo keeps the old text).

## How it is checked
- Scenario `tests/scenarios/08-revisions.yaml`, scenario `autosave`: create, overwrite,
  equal → deleted, own draft overwritten without revision (once chunk 01's draft helper
  exists; until then that step is the named what-if `autosave-own-draft`).
- Display: the notice and status line on the editor, by hand.
