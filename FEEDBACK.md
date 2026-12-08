# Vantage 1.19.0

## `password_schemes` can't verify or write WordPress password hashes
- **Wanted:** sign-in on an existing WordPress `wp_users` table, so the same users log in to
  WordPress and to the Vantage copy with the same password, and passwords the copy sets stay
  readable by WordPress.
- **Tried:**
  ```yaml
  session:
    identity: { table: user }
    password_schemes: [wordpress, argon2id]
  ```
- **Happened:** `wordpress` is not a scheme; only `argon2id` and `pbkdf2_sha512` exist, so the
  whole `application.yaml` is rejected. Rhai has no bcrypt or HMAC-SHA-384 to check it by hand.
- **What the scheme needs to do** (WordPress 6.8+, `wp_check_password` / `wp_hash_password`):
  - verify `$wp$2y$…`: `password_verify(base64(HMAC-SHA-384(key: "wp-sha384", msg: password)),
    substr(hash, 3))`, i.e. bcrypt over the base64 of an HMAC-SHA-384 of the trimmed password;
  - verify `$P$…` / `$H$…`: phpass portable hashes (MD5, iteration count from the 4th char,
    custom base64), as written by WordPress before 6.8 and by most existing sites;
  - verify a 32-character hex MD5 (very old sites, and passwords set directly in the database);
  - verify anything else with PHP `password_verify` semantics (`$2y$` bcrypt, `$argon2id$`);
  - write: `$wp$` + bcrypt (cost 10) over the HMAC-SHA-384 above, so WordPress accepts it and
    doesn't rehash it on its next login.
  Ideally it also works from `session.check_password` and `hash_password` in actions.
- **Workaround (how):** `table/admin_identity.yaml` is a query table over `wp_users` whose
  hidden `demo_pass` column is a constant pbkdf2-sha512 hash of `demo`, checked by
  `session.check_password`. `user_pass` is never read or written.
- **Workaround:** the copy's sign-in accepts the password `demo` for any existing user, by
  username or email (development only, the user's choice). Real passwords wait for the scheme.

## `delete_all()` refused on MySQL tables
- **Wanted:** delete a post's postmeta / term relationships / comments in one call inside an
  `atomic: true` action: `table("postmeta").where("post_id", id).delete_all()`.
- **Happened:** `table takes no delete_all (table: "postmeta")` on a plain `type: mysql` table.
- **Workaround:** `lib/wp.rhai` `delete_rows()` lists the ids and deletes them one by one
  (one query per row).

## `type: mysql` can't set the session `sql_mode`
- **Wanted:** save a draft into an existing WordPress database. WordPress writes
  `0000-00-00 00:00:00` into `post_date_gmt` / `post_modified_gmt` of every draft; it relaxes
  its own session (`wpdb::set_sql_mode`) to be allowed to.
- **Tried:** nothing in YAML: the datasource has no key for it. Vantage keeps the server's
  `sql_mode` and only adds `PIPES_AS_CONCAT`.
- **Happened:** under MySQL 8's default (`STRICT_TRANS_TABLES`, `NO_ZERO_DATE`,
  `NO_ZERO_IN_DATE`) the insert is refused with "Incorrect datetime value".
- **Wanted shape:** `mysql: { session: { sql_mode: "…" } }` on the datasource, or a list of
  init statements run on each new connection.
- **Workaround:** the project's dev MySQL starts with a relaxed server `sql_mode`
  (`composer.yaml`). A production WordPress database would need the same server setting.

## A workflow's `where:` can't read the clock
- **Wanted:** publish scheduled posts when their time comes: a workflow over `post` whose set
  is "status `future` and `post_date_gmt` <= now".
- **Tried:**
  ```yaml
  source: post
  where: 'table.where("post_status", "future").where("post_date_gmt", "<=", now().format("%Y-%m-%d %H:%M:%S"))'
  ```
- **Happened:** `` `where:` Function not found: now () `` (in scenario tests too). The `where`
  scope has only `table`, so no time-based set can be written.
- **Wanted shape:** `now()` / `today()` in `where:`, evaluated on every poll (and on the
  scenario clock in tests).
- **Workaround:** the source is a query table (`table/admin_post_due.yaml`,
  `post_date_gmt <= UTC_TIMESTAMP()`); the scenario sets its rows in `before:` and drops them
  with a `db.ensures` callback, since memory doesn't compute query tables.

## `html::sanitize` drops HTML comments
- **Wanted:** clean post content while keeping WordPress's block markup
  (`<!-- wp:paragraph -->`) and the `<!--more-->` tag, which both WordPress and the public site
  read.
- **Tried:** `html::sanitize("<!-- wp:paragraph -->\n<p>Hi</p>\n<!-- /wp:paragraph -->")`.
- **Happened:** `"\n<p>Hi</p>\n"`: every comment is removed, and a policy can't allow them.
- **Wanted shape:** a policy key such as `comments: true` (or keep comments by default; they
  can't run code).
- **Workaround:** content from administrators and editors is stored unfiltered, as WordPress
  does for its `unfiltered_html` capability (`wp::filter_content`); everyone else's goes
  through `html::sanitize`. The admin's preview renders content in a sandboxed iframe.

## MySQL `DATETIME` can't be read as WordPress's wall-time text
- **Wanted:** read `wp_posts.post_date` as the text WordPress stores (`2026-12-08 02:54:33`,
  and the zero date `0000-00-00 00:00:00`), write it back the same way.
- **Tried:** `type: string` on the column.
- **Happened:** reads still come back as an instant (`2026-12-08T02:54:33.000000Z`) and the
  zero date as `()`; scenario tests (memory) keep the text as written, so the two disagree.
- **Wanted shape:** a column option to read a `DATETIME` as plain text (no zone), or `type:
  string` meaning exactly that.
- **Workaround:** an `after_load` hook on `post` (`wp::db_date`) turns the instant back into
  `YYYY-MM-DD HH:MM:SS` and `()` into the zero date; query tables use `DATE_FORMAT`.
  The same hook is now on `comment` (`comment_date`, `comment_date_gmt`, chunk 04).

## An action body can't read the caller's IP address or User-Agent
- **Wanted:** store the request's address and browser in a new comment
  (`wp_comments.comment_author_IP`, `comment_agent`), as WordPress does for every comment; the
  admin lists the IP and searches by it, and spam checks on the public site's comment form
  (chunk 07) need both.
- **Tried:** looked for `request.ip`, `session.ip` or a headers map in an action body's scope
  (`vantage-rhai`, `vantage-actions`); only `args`, `session`, `table()` and `actions` are
  there. The API itself knows the address (`trust_forwarded`, per-address `rate_limit`), but
  doesn't hand it to the body.
- **Happened:** no way to read either value; admin replies (`comment_reply`) store both empty.
- **Wanted shape:** a read-only `request` map in action bodies run through an API:
  `request.ip` (after `trust_forwarded`) and `request.user_agent` (and `()` on the desktop
  and in scenario tests, or settable there).
- **Workaround:** both columns written as `''`; harmless for the admin's own replies, a real
  gap for visitor comments.

## No "end my other sessions" step
- **Wanted:** WordPress's Profile button "Log Out Everywhere Else": end every session of the
  signed-in person except the one pressing it (chunk 05, `action/user_sessions_end.yaml`).
- **Tried:** the `session.*` steps (`vantage-actions/references/sign-in.md`): only `end()`
  (this one) and `end_all(id)` (all of them) exist; a signed-in session can't read the session
  table to delete the others itself.
- **Happened:** no direct way; the profile screen also can't count the person's sessions to
  show "You are only logged in at this location."
- **Wanted shape:** `session.end_others()` (returns how many ended) and
  `session.count_mine()`, or the same as list verbs.
- **Workaround:** `session.end_all(me)` then `session.create(me, <the current fields>)`; the
  web app swaps in the returned token. Briefly every session of the person, the caller's
  included, is gone.

## `session.end_all` can't run inside `atomic`, nor in scenario tests
- **Wanted:** a role change or a user delete that writes the user's rows and signs the person
  out in one step (chunk 05: `user_update`, `user_set_role`, `user_delete`).
- **Tried:** `session.end_all(id)` in an `atomic: true` body.
- **Happened:** `session.end_all can't be called inside atomic: it would not be rolled back`;
  outside the block, scenario tests (and the desktop while it assumes someone) refuse it:
  `` `end_all` is refused while the desktop assumes a session; restore first ``.
- **Wanted shape:** `end_all` queued until the transaction commits (and dropped on rollback);
  in scenario tests a no-op that the step reports, so the sign-out can be asserted.
- **Workaround:** the writes run in an `atomic { }` block, `end_all` after it inside a
  `try` that ignores only the "assumes a session" refusal. The sign-out isn't covered by any
  test; checked live only.

## No time zones in Rhai
- **Wanted:** WordPress's local times (`post_date`, `comment_date`, "Local time is …") for a
  site set to a named zone such as `Europe/Berlin` (chunks 01 and 06): the offset of an IANA zone
  at a given instant, DST included.
- **Tried:** the date vocabulary (`vantage-rhai/references/action-bodies.md`, "Dates"): one UTC
  type, `add_minutes`, `format`; nothing takes a zone.
- **Happened:** a Rhai-only rule can use only `gmt_offset`, which WordPress blanks (`''`) when a
  city is chosen, so local times came out as UTC.
- **Wanted shape:** `d.in_zone("Europe/Berlin")` / `date_in_zone(text, zone)` and
  `zone_offset_minutes(zone, d)`.
- **Workaround:** MySQL's `CONVERT_TZ` with the server's zone tables: `table/site_clock.yaml`
  (now / local-to-GMT / GMT-to-local) and `offset_minutes` in `admin_site` / `admin_settings`;
  `wp::site_tz` takes today's offset from it. A database without zone tables falls back to
  offset 0, and the Timezone select to the browser's list.

## Files can't be stored in a folder, and images can't be resized
- **Wanted:** uploads that WordPress can still read (chunk 03): each file in `data/uploads/YYYY/MM/`
  (WordPress's `wp-content/uploads`), plus resized copies (thumbnail 150×150 cropped, medium 300,
  medium_large 768, large 1024, 1536, 2048, and a 2560 "-scaled" copy of big images) written
  beside it, as WordPress does on upload.
- **Tried:** a `type: binary` column on the `mysql` datasource (refused: mysql holds no bytes);
  looked for a folder store and an image resize function in the skills.
- **Happened:** files live only in binary cells of SQLite/Postgres (20 MB each); there is no
  file-system store, no S3/GCS store and no resize in Rhai.
- **Wanted shape:** a folder-backed file store for binary columns (a `files:` datasource with a
  root folder and a path column as the id), and an image transform op beside `put_file`
  (`resize`, `crop`, `auto_orient`, `quality`, output format), usable in scenario tests.
- **Workaround:** a `cmd` datasource `uploads` (`scripts/wp-uploads`, `run_in: { service: magick }`,
  an Alpine ImageMagick image from `docker/magick/`) read as `table/upload_run`: the upload action
  `save_to_file`s the staged bytes, the script writes the original or its `-scaled` copy and every
  size into `data/uploads/<dir>/` and copies each output into the run's temp dir, from where
  `put_file` stores it in `upload_file` (SQLite) for the public `media:` route. Every file exists
  twice; `ingress.sh` adds rows for files WordPress wrote. On Colima the run temp dirs
  (`~/Library/Caches/vantage-ui/files`) are mounted into the service at the same path; the macOS
  temp folder isn't shared. Without ImageMagick (the published server's `PATH`) only the original
  is kept and `_wp_attachment_metadata` lists no sizes.

## A media route can't serve a row id that contains `/`
- **Wanted:** WordPress's upload URLs as they are, `/wp-content/uploads/2026/12/photo.jpg`, from a
  `media:` route over `upload_file` whose id is the path under the uploads folder.
- **Tried:** `curl -i <api>/wp-content/uploads/2026/12/Test-03-photo-300x225.jpg` and the same with
  `%2F`: both 404; a row id without `/` on the same route: 200 (2026-12-08).
- **Happened:** the route takes only one path segment as the id.
- **Wanted shape:** the rest of the path as the id (`/wp-content/uploads/` + `2026/12/x.jpg`), so a
  copy can serve files at the original's URLs.
- **Workaround:** a generated SQLite column `route_id = replace(id, '/', '~')` and a read-only table
  key `upload_file_served` keyed by it for the route; the web admin maps WordPress URLs to
  `/wp-content/uploads/2026~12~x.jpg` (`uploadUrl`, `localizeUploads` in `web/admin/src/lib/media.ts`)
  and back before saving content.

## File actions can't run inside `atomic`
- **Wanted:** an upload's attachment rows (MySQL) and its stored files (`upload_file`, SQLite)
  written as one unit, so a failure leaves neither (chunk 03 `media_upload_finish`).
- **Tried:** `atomic: true` on the action.
- **Happened:** `head`, `save_to_file` and `put_file` (and `actions.x()`) are refused with
  "actions can't be called inside atomic".
- **Wanted shape:** the file actions allowed in a transaction on the datasource that holds the
  bytes (they are writes to that table), or a documented two-phase pattern.
- **Workaround:** files first, then the rows in an `atomic { } rollback (e) { }` block whose arm
  deletes the `upload_file` rows and calls `media_remove_files` for the disk copies.

## A client's `where` has no "not like"
- **Wanted:** WordPress's search excludes posts containing a word written as `-word`
  (`lisbon -rain`): one `haystack NOT LIKE '%rain%'` condition per such word (chunk 07 lists.md).
- **Tried:** the operators a client `where` takes (`eq ne gt gte lt lte in not_in like`,
  vantage-client SKILL.md).
- **Happened:** no negated `like`; filtering the loaded rows in the page would break the server's
  paging and totals.
- **Wanted shape:** `{ haystack: { not_like: "rain" } }` (and `.where()` chained per word, which
  already ANDs conditions on one column).
- **Workaround:** `-word` terms are ignored on the public site's search (feature marked `partly`).
- **Also:** `like` matches the value anywhere (the server adds the `%`s and escapes the client's
  own `%`); the skills don't say so. A first try with `%,4,%` matched nothing.

## An API's frontend can't answer 404
- **Wanted:** the public site answers HTTP 404 for an unknown address, a draft or a private post,
  as WordPress does (search engines, link checkers).
- **Tried:** the deep-link fallback (vantage-web "Same-origin rules").
- **Happened:** every path without a file serves `index.html` with 200; the page shows the 404
  screen, the status stays 200.
- **Wanted shape:** a way for the frontend to name its routes (or a small resolver action the
  server calls) so unknown paths get 404, or a `<meta>`/header convention the server honours.
- **Workaround:** the 404 screen with HTTP 200 (chunk 07 questions A8).

## A script action's param can't be a multi-line text box
- **Wanted:** `navigation_save` takes the menu's items as one JSON text (`items: string`); on the
  desktop its param dialog should give a multi-line box to read and edit it (chunk 09).
- **Tried:** `items: { type: string, multiline: true }` under `params:` (form fields take
  `multiline: true`).
- **Happened:** the action was skipped: `/params/items: Additional properties are not allowed
  ('multiline' was unexpected)`.
- **Wanted shape:** the form-field presentation keys (`multiline`, `placeholder`) on `params:` of
  `kind: script`, used by the auto-generated dialog.
- **Workaround:** a one-line box; a `kind: form` wrapper action would be the long way round.

## A query table isn't re-read for API clients after an action writes its source rows
- **Wanted:** the web editor shows the saved post right after `post_save` (an action writing
  `post`), read through the API entity `post_edit` over the query table `admin_post_edit`
  (a `mysql: rhai:` select on `wp_posts`) (chunk 08 live check).
- **Tried:** the client's `db.reconnect()` after the run (the earlier chunks' "query tables are
  re-read when the connection comes back"), then a full page reload.
- **Happened:** the record stayed at its old content and `post_modified` for minutes, across
  reconnects and reloads, while `run_data_script` on the same table read the new row. It caught
  up only after `api: { refresh: 10 }` on the entity (and the API reload that came with it).
- **Wanted shape:** a query table declaring what it reads (`depends_on: [post, postmeta]`) so a
  write to those tables through this app marks it stale, or a run step that does
  (`invalidate("post_edit")`).
- **Workaround:** `api: { refresh: 10 }` on `post_edit`, `posts` and `pages` (and on `revisions`
  and `post_locks`, which need a timed re-read anyway): one query per open list or record every
  10 s.

## An API `refresh:` re-reads every open query table of the client, and each one twice
- **Wanted:** `api: { refresh: 10 }` on `posts` re-runs the `posts` windows the client has open,
  once per interval (the performance budget: one query per open list per interval).
- **Tried:** `refresh: 10` on `posts`, `pages`, `post_edit`, `revisions`, `post_locks` only;
  `site`, `glance`, `authors`, `categories`, `post_months` have no `refresh:` (api/admin.yaml).
  Measured with `query_log` and `perf_stats` (Phase 7, 2026-12-08, sample data, one browser tab).
- **Happened:**
  - web admin Dashboard left open 55 s: `admin_site` 13 fetches, `admin_glance` 13, besides the
    `posts` windows. Every 10 s tick ran `admin_glance` twice, 8-12 ms apart, with the same SQL
    (queries feed seq 428/429 and 437/438). The Posts list and the editor did the same with
    `admin_author`, `admin_category`, `admin_post_month` (2 per tick each). Idle load with the
    Dashboard open: about 1.1 queries/s, where the declared refresh alone would be about 0.4.
  - the same doubling on a plain open, without refresh: the public site's single
    `useCollection(db.global_styles.where({}))` (`load: instant`) sent its SQL twice, 11 ms
    apart (seq 853/857), and likewise `site_settings` and `site_navigation`.
- **Wanted shape:** a refresh re-reads only the entity that declares it, and one subscription is
  one query per open or tick, however many components show it.
- **Workaround:** none in the project: the frontends already subscribe once per entity (the
  client shares inline collections). The query tables are cheap (1-12 ms), so the extra load
  is accepted.

## A client can't count rows per value in one query
- **Wanted:** WordPress's status links ("All (40) | Mine (12) | Published (33) | Drafts (7) |
  Trash (2)") on the web admin's Posts, Pages and Comments lists and the Dashboard's Activity box:
  one `GROUP BY post_status` query per list, as `wp_count_posts()` does.
- **Tried:** `useCount(...)` per status (vantage-client react.md: the only count it offers).
- **Happened:** one `COUNT(*)` per link: 6-9 count queries for one tile on the Posts list,
  9 on Comments, 6 on the Dashboard (1-3 ms each, so cheap, but over the "one query per tile"
  budget). A grouped query table would work but must copy each entity's row rules (authors see
  their own drafts only) by hand.
- **Wanted shape:** `useCount(db.posts.where({...}), { by: "post_status" })` returning a count per
  value, under the same access rules as the entity.
- **Workaround:** one `useCount` per link (kept).
