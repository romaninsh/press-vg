# Writing Settings

## What the user sees
`/wp-admin/options-writing.php`, "Writing Settings":

| label | option | control, default | on save |
|---|---|---|---|
| Default Post Category | `default_category` | select of every category, hierarchical (children indented), `1` (Uncategorized) | `absint` |
| Default Post Format | `default_post_format` | select Standard `0`, Aside, Chat, Gallery, Link, Image, Quote, Status, Video, Audio (only when the theme supports post formats; TT5 does) | stored as given |
| Post via email | `mailserver_url` (`mail.example.com`), `mailserver_port` (`110`), `mailserver_login` (`login@example.com`), `mailserver_pass` (''), Default Mail Category `default_email_category` (1) | text fields, an explanation with three random strings | `strip_tags` + kses (url, login, pass), `absint` (port, category) |
| Update Services | `ping_sites` | textarea, `https://rpc.pingomatic.com/`; only when `blog_public` is `1` | lines trimmed, empty dropped, each `sanitize_url`, joined by `\n` |

`default_link_category` (2) is in the allow-list but only shown when the Links manager is on
(it isn't): WordPress blanks it to `''` on every Writing save.

## What the original's code does
- `wp-admin/options-writing.php`; allow-list `writing` (options.php:151-198): default_category,
  default_email_category, default_link_category, default_post_format, the four mailserver
  options (filter `enable_post_by_email_configuration`), `ping_sites` when `blog_public` = 1,
  `use_smilies` / `use_balanceTags` only for installs older than db 32453.
- The default category is used by `wp_insert_post` when a post has none, and can't be deleted
  (`map_meta_cap` `delete_term`, chunk 01).
- Post via e-mail is read by `wp-mail.php` (a cron-less fetch of a POP3 box). Update services
  are pinged on publish (`generic_ping`).

## What the database shows
Read only (the screen wasn't saved; settings-common.md shows the save path). Current values
are the installer defaults above.

## Anti-patterns
- Settings for services the copy doesn't run (POP3 posting, ping services) shown as if they
  worked: ours doesn't show them (postponed with the Around-the-request items), and leaves
  their values as stored.

## What Vantage already does
- Form and select over a table (`admin_category` of chunk 01, already hierarchical by
  `parent`): nothing to build.

## Our design
- `admin_settings` columns: `default_category`, `default_post_format`,
  `default_email_category`, `mailserver_url`, `mailserver_port`, `mailserver_login`,
  `ping_sites` (never `mailserver_pass`: not shown, not read).
- **Action `settings_writing_save`**, param `default_category` (int). Body: common check; the
  category must be a `term_taxonomy` row with `taxonomy = 'category'` (by `term_id`, which is
  what the option stores), else "Invalid category."; `wp_options::set("default_category", …)`.
- **Web screen `/settings/writing`**: Default Post Category select (categories from chunk 01's
  `categories` entity, indented by depth with `&nbsp;&nbsp;&nbsp;` as WordPress). Default Post
  Format, Post via email and Update Services are not shown (postponed: post formats, e-mail
  posting and pings are out, Around the request).

## How it is checked
Scenario `tests/scenarios/settings.yaml`, scenario `writing` (default category set) with
what-if `not-a-category` (a tag's id refused).
