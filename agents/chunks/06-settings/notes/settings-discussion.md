# Discussion Settings

## What the user sees
`/wp-admin/options-discussion.php`, "Discussion Settings" (all checkboxes store `1` ticked,
`''` unticked, except where noted):

| group | label | option | default |
|---|---|---|---|
| Default post settings | Attempt to notify any blogs linked to from the post | `default_pingback_flag` | 1 |
| | Allow link notifications from other blogs (pingbacks and trackbacks) on new posts | `default_ping_status` (`open` / unticked -> `closed`) | open |
| | Allow people to submit comments on new posts | `default_comment_status` (`open` / `closed`) | open |
| | "Individual posts may override these settings. Changes here will only be applied to new posts." | | |
| Other comment settings | Comment author must fill out name and email | `require_name_email` | 1 |
| | Users must be registered and logged in to comment | `comment_registration` | 0 |
| | Automatically close comments on posts older than [n] days | `close_comments_for_old_posts`, `close_comments_days_old` (number, `absint`) | 0, 14 |
| | Show comments cookies opt-in checkbox, allowing comment author cookies to be set | `show_comments_cookies_opt_in` | 1 |
| | Enable threaded (nested) comments [n] levels deep | `thread_comments`, `thread_comments_depth` (select 2-10, `absint`) | 1, 5 |
| Comment Pagination | Break comments into pages with [n] top level comments per page and the [last/first] page displayed by default. Comments should be displayed with the [older/newer] comments at the top of each page | `page_comments`, `comments_per_page` (`absint`), `default_comments_page` (`newest`/`oldest`), `comment_order` (`asc`/`desc`) | 0, 50, newest, asc |
| Email me whenever | Anyone posts a comment / A comment is held for moderation / Anyone posts a note | `comments_notify`, `moderation_notify`, `wp_notes_notify` | 1, 1, 1 |
| Before a comment appears | Comment must be manually approved / Comment author must have a previously approved comment | `comment_moderation`, `comment_previously_approved` | 0, 1 |
| Comment Moderation | Hold a comment in the queue if it contains [n] or more links | `comment_max_links` (`absint`) | 2 |
| | moderation words textarea | `moderation_keys` (lines trimmed, empty and duplicate lines dropped, joined by `\n`; autoload `off`) | '' |
| Disallowed Comment Keys | textarea | `disallowed_keys` (same; autoload `off`) | '' |
| Avatars | Show Avatars | `show_avatars` | 1 |
| | Maximum Rating G / PG / R / X | `avatar_rating` | G |
| | Default Avatar: Mystery Person, Blank, Gravatar Logo, Identicon, Wavatar, MonsterID, Retro, RoboHash, Initials, Color | `avatar_default` | mystery |

## What the original's code does
- `wp-admin/options-discussion.php`; allow-list `discussion` (options.php:103-129).
- `sanitize_option`: `default_ping_status` / `default_comment_status` `0` or '' -> `closed`;
  counts `absint`; key lists as above.
- Readers (other chunks): new posts take `default_comment_status` / `default_ping_status`
  (chunk 01 editor); the public comment form and moderation rules read the rest
  (`wp-includes/comment.php:check_comment`, `wp_allow_comment`, `wp_check_comment_disallowed_list`,
  chunk 07 and 04); avatars are drawn by `get_avatar` (Gravatar).

## What the database shows
Saved with "Anyone posts a comment" unticked and moderation keys `"  foo \nbar\nfoo\n\n"`:
`comments_notify` '' , `moderation_keys` `foo\nbar`; the four installer `0`s became ''
(settings-common.md). Restored.

## Anti-patterns
- None beyond settings-common.md.

## What Vantage already does
- Form; nothing to build.

## Our design
- `admin_settings` columns: every option in the table above.
- **Action `settings_discussion_save`**, params: the checkboxes as bool
  (`default_pingback_flag`, `ping_open`, `comments_open`, `require_name_email`,
  `comment_registration`, `close_comments_for_old_posts`, `show_comments_cookies_opt_in`,
  `thread_comments`, `page_comments`, `comments_notify`, `moderation_notify`,
  `comment_moderation`, `comment_previously_approved`, `show_avatars`), the numbers as int
  (`close_comments_days_old`, `thread_comments_depth` 2-10, `comments_per_page`,
  `comment_max_links`), `default_comments_page`, `comment_order`, `moderation_keys`,
  `disallowed_keys`. Body: common check; checkboxes through `wp_options::checkbox` (`1`/`''`);
  `default_ping_status` / `default_comment_status` `open` or `closed`; numbers `absint`;
  `thread_comments_depth` outside 2-10 refused "Invalid value."; selects limited to their
  values; key lists through `wp_options::lines`; the two key lists inserted with autoload
  `off` when missing (as WordPress's installer has them). Not params (values kept):
  `wp_notes_notify` (block editor notes don't exist here), `avatar_rating`, `avatar_default`.
- **Web screen `/settings/discussion`**: every row above except "Anyone posts a note", Maximum
  Rating and Default Avatar (we draw initials, no Gravatar: Answers). The e-mail checkboxes stay
  (stored for WordPress; our copy sends no e-mail; a note says so).

## How it is checked
Scenario `tests/scenarios/settings.yaml`, scenario `discussion` (unticked boxes stored as '',
comments closed by default, keys cleaned, depth stored) with what-if `bad-depth`.
