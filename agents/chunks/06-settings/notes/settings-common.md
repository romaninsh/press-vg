# Settings screens: what they share (reading, saving, sanitising, notices, access)

## What the user sees
Settings menu (administrators: `manage_options`): General, Writing, Reading, Discussion, Media,
Permalinks, Privacy (Connectors left out). Each screen is one form with "Save Changes"; after a
save the same screen comes back with "Settings saved." (dismissible) or the error of the first
field that failed ("The email address entered did not appear to be a valid email address.
Please enter a valid email address.", …) while the other fields are saved.

## What the original's code does
- `wp-admin/options.php` (`action=update`, `option_page=<screen>`): `manage_options` (filter
  `option_page_capability_<page>`), nonce, then for every option of the screen's allow-list
  (`$allowed_options`, options.php:90-213) `update_option($name, trim(unslash($_POST[$name])))`.
  **An option missing from the POST (an unchecked checkbox) is saved as `null`**, which
  `update_option` stores as `''` (seen: `comments_notify` `1` -> `''` after unticking; `0`-valued
  options untouched by the user turn from `0` into `''` on the first save). Options the screen
  lists but doesn't show (`image_default_size`, `image_default_align`,
  `image_default_link_type` on Media; `default_link_category` and the post-by-email fields when
  hidden) are written the same way.
- `wp-includes/option.php:update_option`: runs `sanitize_option`
  (`wp-includes/formatting.php:sanitize_option`, per-option rules listed in each screen's note),
  writes only when the value changed, creates the row when missing with `autoload = 'auto'`
  (seen: `new_admin_email`, `WPLANG` created on the first General save, autoload `auto`),
  then fires `update_option_<name>` hooks (side effects in the screen notes).
- A sanitising error (`add_settings_error`) keeps the old value of that option only.
- After saving: redirect to the screen with `settings-updated=true`; "Settings saved." unless an
  error was registered.
- Values are stored as text; booleans as `1` / `''` (or `0` from the installer), counts as
  digits.

## What the database shows
- General saved unchanged (2026-12-08): `new_admin_email` (`demo@example.com`, autoload `auto`)
  and `WPLANG` (`''`, `auto`) created; nothing else changed.
- Discussion saved with "Anyone posts a comment" unticked and moderation keys
  `"  foo \nbar\nfoo\n\n"`: `comments_notify` `1` -> `''`; `close_comments_for_old_posts`,
  `comment_moderation`, `comment_registration`, `page_comments` `0` -> `''` (not touched by
  the user); `moderation_keys` -> `foo\nbar`. Ticking the box again stored `1`; the four `0`s
  stayed `''` (put back to `0` afterwards with `update_option`).

## Anti-patterns
- A save that half-succeeds (one field refused, the rest written, a red notice): ours checks
  every field first and refuses the whole save with the field's message, so what the form shows
  is what is stored. The fields keep their typed values for correction.
- Write-on-read: the Reading screen saves `show_on_front` while drawing the page
  (options-reading.php:76-83). Ours decides it on save only (settings-reading.md).
- One generic `options.php` that saves whatever list a form names: ours has one action per
  screen with typed params, so the API refuses unknown fields.

## What Vantage already does
- Forms, typed params, required fields and the refusal message under the form: the web form
  calls the action; nothing to build.
- One atomic write of several option rows: `atomic: true`.
- Desktop: `page/options.yaml` over `option` (every row) exists; nothing to build.
- Reads restricted to administrators: a table rule on the settings query table.

## Our design
- **lib/wp_options.rhai** (new; helpers get handles passed in):
  - `get(options, name)` -> value or `()`;
  - `set(options, name, value)`: text value; patch the row when it exists and differs; insert
    `#{ option_name, option_value, autoload: "auto" }` when missing (WordPress's default for a
    new option). Returns whether it wrote;
  - `checkbox(v)`: `true` -> `"1"`, `false`/`()` -> `""` (WordPress's unticked value), so a
    WordPress-saved and a Vantage-saved form leave the same rows;
  - `absint(v)`, `int_min1(v)` (posts_per_page rule), `text_kses(v)` (strip tags +
    `wp_kses_data` equivalent: `html::text` then escape `<`, `>`), `esc_html(v)` (`&`, `<`,
    `>`, `"`, `'` to entities), `lines(v)` (split on newlines, trim, drop empty, unique, join
    with `\n`), `url(v)` (`sanitize_url`), `clear_rewrite_rules(options)` (sets `rewrite_rules`
    to `''`: WordPress rebuilds them on its next request, `class-wp-rewrite.php:wp_rewrite_rules`
    "if empty, refresh"; that is how `flush_rewrite_rules` leaves the row until a request
    regenerates it).
  - The email check is `wp_user::is_email` from chunk 05 (`lib/wp_user.rhai`), shared.
- **Query table `admin_settings`** (`table/admin_settings.yaml`, datasource `wp`, one row,
  id `id` = 1): a column per option named in the seven screen notes, pivoted with
  `MAX(CASE WHEN option_name = … THEN option_value END)` from `wp_options WHERE option_name IN
  (…)`, like `admin_site`. Only named options: never `auth_key`, salts, `cron`, `rewrite_rules`.
  Rule of its own: without `manage_options`, no rows (`invariants: id: { script: }`,
  `table.where("id", 0)`). Columns `offset_minutes` and `local_now` (settings-general.md) are
  computed here too.
- **`admin_site`** (chunk 01) stays the small public row everyone reads; it gains the display
  options every role needs: `blogdescription`, `home`, `date_format`, `time_format`,
  `start_of_week`, `timezone_string`, `gmt_offset`, `offset_minutes`, `show_on_front`,
  `page_on_front`, `page_for_posts`, `wp_page_for_privacy_policy`, `posts_per_page`,
  `permalink_structure`, `category_base`, `tag_base`, `default_category`,
  `default_comment_status`, `default_ping_status`.
- **API** `api/admin.yaml`: entity `settings` over `admin_settings` (deny writes), actions
  `settings_general_save`, `settings_writing_save`, `settings_reading_save`,
  `settings_discussion_save`, `settings_media_save`, `settings_permalink_save`,
  `settings_privacy_set_page`, `settings_privacy_create_page`.
- **Every save action** (`kind: script`, `atomic: true`): first
  `wp::can(session.caps, "manage_options")` else "Sorry, you are not allowed to manage options
  for this site."; then sanitise every field (refusing with the field's message, nothing
  written); then `wp_options::set` per option in the screen's allow-list order; options the
  screen doesn't show are left alone (unlike WordPress, which blanks them); then the side
  effects; returns `#{ saved: true }` plus screen-specific data. The web screen shows
  "Settings saved.".
- **Web screens** `/settings/general`, `/settings/writing`, `/settings/reading`,
  `/settings/discussion`, `/settings/media`, `/settings/permalinks`, `/settings/privacy`
  (`web/admin/src/pages/settings/*.tsx`), sharing one `SettingsForm` component (a WordPress
  `form-table`: label column, field column, description under the field, Save Changes). Menu
  Settings with the seven entries, shown with `manage_options`.

## How it is checked
Scenarios `tests/scenarios/settings.yaml` (one root scenario per screen, sanitising and side
effects as asserts). Access: `admin_settings` read cases (roles-and-capabilities.md of chunk
05: demo reads 1 row, maria 0); a save as maria is refused (scenario what-if). Side by side
with each WordPress screen; after the first real save, reopen the WordPress screen and check
it shows the same values.
