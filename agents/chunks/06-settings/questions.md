# 06 Settings: questions

## Open
(none: the user asked to proceed without stopping; defaults below)

## Answered (default taken)
- Q-A1 (Administration Email Address, settings-general.md): applied at once, no confirmation
  e-mail (no e-mails, Around the request): `admin_email` and `new_admin_email` both set,
  `adminhash` deleted. WordPress waits for the link in the e-mail. -> specced
- Q-A2 (A save with one bad field, settings-common.md): the whole save is refused with that
  field's message and nothing is written; WordPress writes the other fields and keeps the bad
  one's old value. -> specced
- Q-A3 (Site Language): not shown; the copy is English only; `WPLANG` kept as stored.
  -> postponed
- Q-A4 (Settings for things the copy doesn't do): Post via email, Update Services, Default Post
  Format, "Anyone posts a note", Maximum Rating and Default Avatar are not shown, their values
  kept. The comment e-mail checkboxes and "Anyone can register" stay on the screens (they are
  WordPress's and harmless), with a note that the copy sends no e-mail and has no registration
  screen. -> specced / postponed as listed in features.md
- Q-A5 (Timezone list, settings-general.md): from MySQL's `mysql.time_zone_name` (city zones
  of WordPress's ten continents plus UTC) and offsets UTC-12 … UTC+14; the effective offset
  computed in SQL with `CONVERT_TZ`. If the production database user can't read `mysql.*` or
  the zone tables are empty, the browser's zone list is used and the save trusts it.
  FEEDBACK candidate: time zones in Rhai. -> specced
- Q-A6 (Permalinks `.htaccess` block): not built; proposed `won't` (the copy serves no PHP and
  never writes the original's files). Coordinator to confirm with the user at the end of the
  chunk. -> postponed
- Q-A7 (Privacy page "Create"): a draft page "Privacy Policy" with our own short starter text,
  not WordPress's suggested policy text (we don't copy its text). The Policy Guide tab is not
  built. -> specced / postponed
- Q-A8 (Site Icon): waits for chunk 03 (media picker and the cropped sizes WordPress makes).
  -> postponed

## Postponed
- Site Icon (chunk 03), Site Language, Policy Guide, the left-out Writing and Discussion fields.

## For the coordinator (not for the user)
- FEEDBACK candidates: (1) time zones in Rhai (offset of an IANA zone at an instant), used by
  every local date WordPress stores; (2) none other.
- Cross-chunk: chunk 01's `wp::modified_now` must use the effective offset
  (`admin_site.offset_minutes`), not `gmt_offset`, which is '' whenever a city zone is chosen.
  Chunk 01's `admin_site` gains the display options listed in settings-common.md.
- `lib/wp_user.rhai` (`is_email`, URL rule) is shared with chunk 05; `lib/wp_options.rhai` is
  new here.
- Fixture `tests/fixtures/settings.json` written by hand from the database (2026-12-08);
  re-freeze with `test_freeze` if the loader wants other keys.

## Implementer decisions
- I1 Local times: `wp::site_tz` now takes today's offset from `site_clock` (MySQL
  `CONVERT_TZ`) when a named zone is set, so every fallback in `lib/wp.rhai` (not only
  `now_local`) uses the effective offset; `admin_site` / `admin_settings` expose
  `offset_minutes`. Rhai has no zones (FEEDBACK.md).
- I2 `admin_timezone` reads `mysql.time_zone_name` (490 zones on this server); empty → the
  web app uses the browser's list and the save trusts the name.
- I3 General save: `admin_email` and `new_admin_email` set, `adminhash` deleted, at once;
  `users_can_register` stored `1`/`0`; start of week outside 0-6 refused "Invalid value.".
- I4 Every save refuses whole on the first bad field (Q-A2); options not on a screen are never
  written (no blanking). `rewrite_rules` is only patched when the row exists.
- I5 Privacy "Use This Page" always answers "Privacy Policy page updated successfully." (the
  menus variant is for themes with classic menus; ours has none). The page list offers draft
  and published pages.
- I6 The seven screens live in one file, `web/admin/src/pages/settings/SettingsScreens.tsx`,
  on the shared `components/SettingsForm.tsx`.
- I7 Scenario `settings.yaml`: the `not-admin` what-if had no `do:`; given the General save.
  A step name with ` #` quoted. Fixture: `admin_identity` 1 and 2 added.
- I8 Desktop: `page/options.yaml` toolbar has one entry per screen (each action's own form).
- I9 Not verified live: no settings save reached MySQL (MCP writes off).

## Test records (in the original)
All on 2026-12-08, all put back:
- [x] General saved unchanged, then Timezone `UTC+2`, then `Europe/Berlin` with date `j.n.Y`
  and time `H:i`, then back to `UTC+0`, `F j, Y`, `g:i a` (`gmt_offset` 0, `timezone_string`
  ''). Left behind by WordPress's own first save: options `new_admin_email`
  (`demo@example.com`) and `WPLANG` ('') with autoload `auto` (WordPress creates them on any
  General save; harmless).
- [x] Discussion saved with "Anyone posts a comment" unticked and moderation keys; then ticked
  and keys emptied; `close_comments_for_old_posts`, `comment_moderation`,
  `comment_registration`, `page_comments` set back from '' to `0` with `update_option`.
- [x] Permalinks "Post name" with category base `topics/`, then back to Plain with empty bases;
  `rewrite_rules` is rebuilt by WordPress (now 94 rules, it was '' before).
