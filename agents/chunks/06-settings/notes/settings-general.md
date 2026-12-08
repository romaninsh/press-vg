# General Settings

## What the user sees
`/wp-admin/options-general.php`, "General Settings":

| label | field (option) | control, default | on save (sanitize_option and options.php) |
|---|---|---|---|
| Site Title | `blogname` | text; install "My Site" (seed `demo`) | invalid UTF-8 stripped (emoji encoded), then `esc_html` (`Tom & Jerry` -> `Tom &amp; Jerry`) |
| Tagline | `blogdescription` | text, '' ; "In a few words, explain what this site is about. Example: “Just another WordPress site.”" | as Site Title |
| Site Icon | `site_icon` | media picker ("Choose a Site Icon", "Remove Site Icon"), 0 | `absint`; an attachment id |
| WordPress Address (URL) | `siteurl` | url; disabled when `WP_SITEURL` is defined | must match `http(s)://…`, else "The WordPress address you entered did not appear to be a valid URL. Please enter a valid URL."; `sanitize_url` |
| Site Address (URL) | `home` | url; disabled when `WP_HOME`; "Enter the same address here unless you want your site home page to be different from your WordPress installation directory." | same, "The Site address you entered…" |
| Administration Email Address | `new_admin_email` (shows `admin_email`) | email; "This address is used for admin purposes. If you change this, an email will be sent to your new address to confirm it. The new address will not become active until confirmed." | `sanitize_email`, `is_email`, else "The email address entered did not appear to be a valid email address. Please enter a valid email address." |
| Membership | `users_can_register` | checkbox "Anyone can register", 0 | `absint` (unticked -> `0`, the one checkbox stored as 0) |
| New User Default Role | `default_role` | select of roles minus administrator and editor (filter `default_role_dropdown_excluded_roles`), `subscriber` | unknown role -> `subscriber` |
| Site Language | `WPLANG` | select, only when languages are installed or installable; '' = English (United States) | must be an installed language, else kept |
| Timezone | `timezone_string` / `gmt_offset` | select: cities grouped by continent, "UTC", and "Manual Offsets" UTC-12 … UTC+14 (quarter hours where they exist); "Choose either a city in the same timezone as you or a UTC (Coordinated Universal Time) time offset."; "Universal time is 2026-12-08 02:53:52." and local time | see below |
| Date Format | `date_format` | radios `F j, Y`, `Y-m-d`, `m/d/Y`, `d/m/Y`, `d.m.Y`, Custom + text, preview; default `F j, Y` | custom radio value `\c\u\s\t\o\m` takes the text field; `strip_tags`, `wp_kses_data` |
| Time Format | `time_format` | radios `g:i a`, `g:i A`, `H:i`, Custom; default `g:i a`; link "Documentation on date and time formatting" | same |
| Week Starts On | `start_of_week` | select Sunday 0 … Saturday 6; default 1 | `absint` |

Timezone (options.php:282-304):
- a `UTC+2`, `UTC-5.5` choice -> `gmt_offset` = the number (`2`, `-5.5`), `timezone_string` = '';
- a city or `UTC` -> `timezone_string` = it; `gmt_offset` is not posted and becomes `''`
  (`sanitize_option('gmt_offset', null)`); WordPress computes the offset from the zone when
  read (`wp_timezone_override_offset`);
- not in PHP's zone list -> kept as it was, error "The timezone you have entered is not valid.
  Please select a valid timezone.".
When `timezone_string` is '' the select shows `UTC+<gmt_offset>`; with offset 0 and no zone
it selects "UTC" (seed).

## What the original's code does
- `wp-admin/options-general.php` (form), `wp-admin/options.php` (save: allow-list `general`:
  blogname, blogdescription, site_icon, gmt_offset, date_format, time_format, start_of_week,
  timezone_string, WPLANG, new_admin_email, siteurl, home, users_can_register, default_role).
- `wp-includes/formatting.php:sanitize_option`, cases above.
- Side effects:
  - `update_option_new_admin_email` (`wp-admin/includes/misc.php`): when different from
    `admin_email`, stores `adminhash` (`hash`, `newemail`) and e-mails a confirmation link;
    `options.php?adminhash=…` then sets `admin_email` and deletes `adminhash` and
    `new_admin_email`. A pending change shows "There is a pending change of the admin email to
    <x>. Cancel".
  - `update_option_home` / `update_option_siteurl` -> `update_home_siteurl` ->
    `flush_rewrite_rules()`; `update_option_home` also `wp_update_https_migration_required`.
  - `update_option_start_of_week`, `update_option_gmt_offset` -> calendar cache cleared
    (a transient; nothing for us).
  - WPLANG: downloads a language pack when allowed.

## What the database shows
- Saved unchanged: `new_admin_email` and `WPLANG` rows created (autoload `auto`).
- Timezone `UTC+2`: `gmt_offset` `0` -> `2`, `timezone_string` stays ''.
- Timezone `Europe/Berlin`, custom date `j.n.Y`, time `H:i`: `timezone_string`
  `Europe/Berlin`, `gmt_offset` `''`, `date_format` `j.n.Y`, `time_format` `H:i`.
- Put back with `UTC+0`, `F j, Y`, `g:i a` (gmt_offset `0`, timezone ''), 2026-12-08.

## Anti-patterns
- Two options for one fact (`timezone_string` and `gmt_offset`, one of them blanked): kept as
  stored (WordPress reads them), but we compute the effective offset once, in SQL, in
  `admin_settings.offset_minutes` / `admin_site.offset_minutes`, so no screen repeats the rule.
- The confirmation e-mail for a new admin address: no e-mails (Around the request); default
  taken: the address applies at once.

## What Vantage already does
- Form, params and refusal: nothing to build.
- No time zones in Rhai (`vantage-rhai` "Dates": one UTC type). The zone offset comes from MySQL
  instead (`CONVERT_TZ`, time zone tables loaded on this server: 1,795 names).

## Our design
- **`admin_settings` / `admin_site` columns** (settings-common.md) for this screen: `blogname`,
  `blogdescription`, `site_icon`, `siteurl`, `home`, `admin_email`, `new_admin_email`,
  `users_can_register`, `default_role`, `WPLANG`, `timezone_string`, `gmt_offset`,
  `date_format`, `time_format`, `start_of_week`, and
  `offset_minutes` = `CASE WHEN timezone_string <> '' THEN COALESCE(TIMESTAMPDIFF(MINUTE,
  UTC_TIMESTAMP(), CONVERT_TZ(UTC_TIMESTAMP(), 'UTC', timezone_string)), 0) ELSE
  ROUND(COALESCE(NULLIF(gmt_offset, ''), '0') * 60) END`, `local_now` =
  `DATE_FORMAT(UTC_TIMESTAMP() + INTERVAL offset_minutes MINUTE, '%Y-%m-%d %H:%i:%s')`.
  When MySQL has no zone tables `CONVERT_TZ` is NULL and the offset falls back to 0: FEEDBACK
  candidate "time zones in Rhai (offset of an IANA zone at an instant)".
- **Fix in chunk 01's `lib/wp.rhai` `wp::modified_now`**: read `offset_minutes` from
  `admin_site` instead of `gmt_offset` (today a site set to `Europe/Berlin` has `gmt_offset`
  '' and gets UTC local times: wrong `post_date` / `post_modified`).
- **Query table `admin_timezone`** (id `name`): `name` from `mysql.time_zone_name` where the
  name starts with `Africa/`, `America/`, `Antarctica/`, `Arctic/`, `Asia/`, `Atlantic/`,
  `Australia/`, `Europe/`, `Indian/`, `Pacific/`, plus `UTC` (WordPress's `wp_timezone_choice`
  groups). Used by the select and by the save check. If the server can't read `mysql.*`, the
  web app falls back to `Intl.supportedValuesOf('timeZone')` and the save skips the check
  (questions.md).
- **Action `settings_general_save`**, params `blogname`, `blogdescription`, `siteurl`, `home`,
  `admin_email`, `users_can_register` (bool), `default_role`, `timezone` (a zone name or
  `UTC+n` / `UTC-n`), `date_format`, `time_format`, `start_of_week` (int). Body (after the
  common check):
  - sanitise: `blogname`/`blogdescription` `esc_html`; URLs must start `http://` / `https://`
    (messages above) then `url()`; email `is_email` else the message above; `default_role`
    must be a role key of `wp_user_roles` other than `administrator` and `editor` (the roles
    the select offers), else "Sorry, you are not allowed to give users that role.";
    `date_format`/`time_format` `text_kses`; `start_of_week` 0-6;
  - timezone: `UTC±n` -> `gmt_offset` n (digits, `.`, `-` kept), `timezone_string` ''; a
    name in `admin_timezone` -> `timezone_string` name, `gmt_offset` ''; else "The timezone
    you have entered is not valid. Please select a valid timezone.";
  - write in WordPress's order: blogname, blogdescription, gmt_offset, date_format,
    time_format, start_of_week, timezone_string, new_admin_email, siteurl, home,
    users_can_register (`1` / `0`: `absint`), default_role; and, the default taken for the
    e-mail, `admin_email` = the new address and any `adminhash` row deleted;
  - `siteurl` or `home` changed: `wp_options::clear_rewrite_rules`.
  - `site_icon` and `WPLANG` are not params (postponed).
- **Web screen `/settings/general`**: the table above minus Site Icon (postponed until chunk 03)
  and Site Language (English only); a warning under the two URLs: "Changing these moves the
  site, the original WordPress included." Date and time format previews rendered with the
  shared PHP-date-format formatter of the web app (`web/admin/src/lib/phpDate.ts`, also used by
  every date column, chunk 01); "Universal time is …" and "Local time is …" from
  `local_now`. Timezone select: "UTC", continents as `<optgroup>`s with city names
  (underscores as spaces, as WordPress), "Manual Offsets" UTC-12 … UTC+14.

## How it is checked
Scenario `tests/scenarios/settings.yaml`, scenario `general` (escaping, offset zone, named
zone, custom formats, admin email, rewrite rules cleared on a URL change) with what-ifs
`bad-email`, `bad-url`, `bad-timezone`, `editor-role-refused`, `not-admin`. `offset_minutes`
is a read: `run_data_script` on `admin_site` with the zone set to `Europe/Berlin` gives 60 in
winter.
