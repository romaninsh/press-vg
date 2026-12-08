# 08 Revisions: questions

## Open
(none: the user asked to proceed without stopping; defaults below)

## Answered (default taken)
- Q1 (Revisions limit, 2026-12-08): the reference sets no `WP_POST_REVISIONS`, so unlimited.
  Default: unlimited, as a constant `wp::revisions_to_keep()` in `lib/wp.rhai`; no settings
  screen. → specced (revision-on-save.md)
- Q2 (Lock refresh interval): WordPress renews every 10 s on the edit screen, window 150 s.
  Default: renew every 30 s, window 150 s; lists see a lock within 10 s (query table re-read).
  → specced (post-lock.md)
- Q3 (Stale equal autosave): WordPress deletes it while rendering the editor. Default: we never
  write on read; no notice is shown and the row is replaced by the next autosave. → specced
  (autosave.md)
- Q4 (Browser backup): default kept, in `sessionStorage` like WordPress. → specced (autosave.md)
- Q5 (Cleanup cadence): WP-Cron daily, on page visits. Default: workflows polling hourly; same
  7-day and 30-day rules. → specced (cleanup-workflow.md)
- Q6 (Diff): WordPress diffs on the server per slider move. Default: diff in the browser with an
  npm diff package, same Removed/Added split view. → specced (compare-screen.md)

## Implementer decisions (2026-12-08, second implementer)
- I1 The first implementer left the server side (actions, `lib/wp.rhai` helpers, workflows
  `cleanup_auto_drafts` / `cleanup_trash` registered, scenarios green) but no web screens, no
  `admin_revision` / `admin_post_lock` tables and nothing in `api/admin.yaml`. Added:
  `table/admin_revision.yaml` (derived-table wrap as 07's I2, `is_current` per compare-screen.md,
  read rule = `admin_post_edit`'s on the parent's author/type), `table/admin_post_lock.yaml`
  (locks younger than 150 s; old `_edit_lock` values without `:user` are not shown — WordPress
  falls back to `_edit_last`), entities `revisions` and `post_locks` (both `refresh: 10`),
  `post_edit.post_modified_gmt`, and the actions `post_autosave`, `post_lock_take`,
  `post_lock_release`, `revision_restore`.
- I2 `post_edit`, `posts` and `pages` got `api: { refresh: 10 }`: after `post_save` the editor
  kept showing the old record across reconnects and reloads (FEEDBACK.md "A query table isn't
  re-read…"). One query per open record/list every 10 s.
- I3 Web: `/revisions/:id` (pages/Revisions.tsx; diff with the npm `diff` package, word marks
  inside changed line pairs, text shown as source), Publish box line + Revisions box
  (components/Revisions.tsx; box id `revisionsdiv` joins Screen Options only when there are 2+
  revisions, hidden by default), autosave every 60 s only when title/content/excerpt differ from
  the last saved/autosaved text, newer-autosave notice computed once on load, browser backup in
  `sessionStorage` `press-autosave-<id>`, lock hook (hooks/useEditLock.ts: take on open, renew
  30 s, release on route leave and `pagehide`), lock dialogs, lock icon + "X is currently
  editing" in the Posts and Pages lists, "N posts not updated, somebody is editing it/them." after
  bulk trash / bulk edit. Preview autosaves first (post_preview).
- I4 The slider's tick tooltip is the browser's `title` text (author, time ago, date), not
  WordPress's hover card. The two-handle mode uses two range inputs on one track.
- I5 Desktop reachability: Posts page toolbar `post_autosave`, `post_lock_take` (param dialogs);
  row actions "Take edit lock", "Release edit lock", "Restore This Revision" (on revision rows).
- I6 `/revisions/*` keeps the Posts menu open, also for page revisions (minor).
- I7 Live check (2026-12-08): post 69 "Test 01: In two cats" saved twice in the web editor →
  revisions 87 and 88 (`69-revision-v1`, author 1, dates = the saves), `_edit_last 1`,
  `_edit_lock <t>:1`; compare screen shows Removed/Added word marks; an autosave 60 s after
  typing wrote row 89 `69-autosave-v1` and the reload showed "There is an autosave… View the
  autosave". Two browsers (demo, maria): the list showed the lock, demo got the take-over dialog,
  Take over gave maria "demo has taken over…".

## Test records added by the implementer (in the shared database)
- [ ] post 69 "Test 01: In two cats": content changed to "Live revision check: second save…",
  revisions 87, 88 and autosave 89 (remove with the other Test 01 posts before handover)
- [ ] post 68 "Test 01: In child cat": `_edit_lock` rows touched by the lock check (expired)
- [ ] usermeta user 1 `closedpostboxes_dashboard = a:0:{}` (collapse + expand check)

## Notes for other chunks (not questions)
- 01: every save action (`post_save`, `post_quick_edit`, `post_bulk_edit`, `quick_draft`, …)
  calls `wp::save_revision` after `wp::write_post`, and `wp::set_lock` on save;
  `wp::lock_holder` guards trash, quick edit and bulk edit (`post_trash` returns `locked`);
  `post_autosave` and `revision_restore` reuse `wp::write_post`; `wp::delete_post` deletes
  revisions (already in 01's trash.md). 01's `db` map gains `user: table("user")`.
  `revisionsdiv` is in the editor's default hidden boxes. 01's Preview calls `post_autosave`.
- 02, 09, 11: page saves, `navigation_save`, `styles_apply` call `wp::save_revision`.
- 04: the trash cleanup calls 04's `comment_delete` for comments due.

## Test records (in the original)
All created through WordPress functions in the `wordpress` container and deleted again
(`wp_delete_post(…, true)`), 2026-12-08:
- [x] post 43 "Test 08 revisions" with revisions 44, 45, 55 and autosaves 46/82 (deleted)
- [x] post 56 "Test 08 draft autosave" (deleted)
- [x] `wp_global_styles` post 6: revisions 79, 80, 81 from the 11 study (deleted; post 6's
  content put back, its `post_modified` moved to 2026-12-08 02:57:40)
- [x] `wp_navigation` 76 "Test 09 menu" (draft) with revision 77 (deleted)
- [x] option `site_logo` added then removed; option `site_icon` set and put back to `0` (its row
  was re-created: id 180, autoload `auto` instead of `on`)
