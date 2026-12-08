# Screen Options (Posts list, editor, Categories, Tags)

## What the user sees
A "Screen Options" tab at the top right of the screen opens a panel:
- Posts list (`edit.php`): "Columns" checkboxes Author, Categories, Tags, Comments, Date;
  "Pagination: Number of items per page:" (number, default 20); "View mode": Compact view /
  Extended view; "Apply". Column checkboxes take effect at once (no Apply needed).
- Categories (`edit-tags.php?taxonomy=category`): Columns Description, Slug, Count; items per
  page (default 20); Apply. Tags: the same.
- Editor (`post.php`): "Screen elements" checkboxes Featured image, Excerpt, Discussion, Slug,
  Author, Categories, Tags (Revisions comes with 08; Custom Fields and Format are out of scope);
  "Layout": 1 column / 2 columns.

## What the original's code does
- Per page: `wp-admin/includes/misc.php:set_screen_options` (699) saves the user meta
  `edit_post_per_page` (posts), `edit_category_per_page`, `edit_post_tag_per_page`; values
  outside 1–999 are ignored silently.
- Hidden columns: `wp_ajax_hidden_columns` (ajax-actions.php 1860) saves
  `manage<screen>columnshidden`, e.g. `manageedit-postcolumnshidden`, a serialized list of
  column ids (`tags`, `comments`, `author`, `categories`, `date`; `description`, `slug`,
  `posts` on terms). No meta = nothing hidden.
- View mode: `posts_list_mode` in the per-user settings string `wp_user-settings`
  (`a=b&posts_list_mode=excerpt`), with `wp_user-settings-time` (unix time). Default `list`.
- Editor boxes: `metaboxhidden_post` (serialized list of box ids); when absent WordPress hides
  `slugdiv`, `trackbacksdiv`, `postcustom`, `postexcerpt`, `commentstatusdiv`, `commentsdiv`,
  `authordiv`, `revisionsdiv` (`screen.php:get_hidden_meta_boxes` 167). Layout:
  `screen_layout_post` (1 or 2, default 2).

## What the database shows
Applying 7 per page on the Posts list (curl as demo): usermeta `edit_post_per_page` = `7`.
Hiding Tags and Comments: `manageedit-postcolumnshidden` =
`a:2:{i:0;s:4:"tags";i:1;s:8:"comments";}`.

## Anti-patterns
- Settings split between user meta and a cookie-mirrored settings string. We read and write
  the same keys (WordPress shows the same choices), through one pair of actions.
- A per-page value out of range is dropped silently; ours refuses with a message.

## What Vantage already does
- Per-user values need the signed-in user: `session.user_id` in a script action. Actions
  return maps to the web client, so reading the options is an action too (an entity `scope`
  would turn off every project action for scoped principals: vantage-api, "scope").

## Our design
Box ids and column ids are WordPress's, so both apps share the choices.

| screen arg | per page key (default) | hidden key (default) | other |
|---|---|---|---|
| `edit-post` | `edit_post_per_page` (20) | `manageedit-postcolumnshidden` (none) | `mode` from `wp_user-settings` `posts_list_mode` (`list`) |
| `edit-category` | `edit_category_per_page` (20) | `manageedit-categorycolumnshidden` (none) | |
| `edit-post_tag` | `edit_post_tag_per_page` (20) | `manageedit-post_tagcolumnshidden` (none) | |
| `post` | | `metaboxhidden_post` (the eight above) | `layout` from `screen_layout_post` (2) |

- Action `screen_options_get` (`kind: script`, `label: Screen options`), params `screen`
  (string, one of the four). Returns `#{ per_page: int, hidden: string, mode: string, layout: int }`
  (`hidden` comma-separated; unused fields 0/`""`). Reads `usermeta` of `session.user_id`
  with `php::maybe_unserialize`; a desktop session reads user 1.
- Action `screen_options_save` (`kind: script`, `atomic: true`, `label: Save screen options`),
  params `screen`, `per_page` (int, optional), `hidden` (string, optional), `mode` (string,
  optional: `list` or `excerpt`), `layout` (int, optional: 1 or 2). Only given keys are written.
  Per page outside 1–999 → `fail("Enter a number from 1 to 999.")`. `hidden` is written as a
  serialized list; `mode` merges `posts_list_mode=<mode>` into `wp_user-settings` (keeping the
  other pairs, URL-encoded as WordPress writes them) and sets `wp_user-settings-time` to the unix
  time. Unknown `screen` → `fail("Unknown screen")`. One usermeta row per key (update or insert).
- `api/admin.yaml`: both in `actions:`.
- Web: the "Screen Options" tab on the Posts list, the editor and the two term screens; the
  list's page size comes from `per_page` (replacing `PER_PAGE = 20`).

## Scenario
tests/scenarios/posts.yaml, scenario `screen-options` (defaults, save per page and hidden
columns serialized, mode merged into `wp_user-settings`, out-of-range refused, editor boxes).
