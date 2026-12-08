# Dashboard Screen Options: hide, collapse and order the widgets

## What the user sees
- **Screen Options** tab (top right of the Dashboard) opens "Screen elements": "Some screen
  elements can be shown or hidden by using the checkboxes. Expand or collapse the elements by
  clicking on their headings, and arrange them by dragging their headings or by clicking on the
  up and down arrows." and checkboxes: At a Glance, Activity, Quick Draft, Welcome (ours; in
  WordPress also Site Health Status and WordPress Events and News). Unticking hides the widget
  at once; the choice is kept per user.
- Each widget header: the title, **Move up** / **Move down** arrow buttons, and the
  **Show or hide panel** toggle (collapses to the header). Moving up from the top of a column
  goes to the end of the previous column; down from the bottom goes to the start of the next.
  Widgets can also be dragged between the columns (up to four columns, fewer on narrow screens).
  Empty columns show a dashed "Drag boxes here" area while dragging.

## What the original's code does
- `ajax-actions.php:wp_ajax_closed_postboxes` (from `js/postbox.js:save_state`, on any toggle
  or checkbox): `closed` and `hidden` = comma lists of the ids of every postbox on the page that
  is closed / hidden; `array_filter(explode(','))`; `update_user_meta(user,
  "closedpostboxes_dashboard", $closed)` and `"metaboxhidden_dashboard"` (minus `submitdiv`,
  `linksubmitdiv`, `manage-menu`, `create-menu`). Arrays are stored PHP-serialized.
- `wp_ajax_meta_box_order` (from `save_order`, after a move or drag): `order[normal]`,
  `order[side]`, `order[column3]`, `order[column4]` = the ids in each column, comma-joined;
  `update_user_meta(user, "meta-box-order_dashboard", $order)`; `page_columns` is 0 on the
  dashboard, so `screen_layout_dashboard` is not written.
- `do_meta_boxes` reads `meta-box-order_dashboard` to place boxes (ids not registered are
  ignored; registered ones missing from the order go to their default context); hidden boxes
  come from `get_hidden_meta_boxes` (`metaboxhidden_dashboard`; no default hidden boxes on the
  dashboard).
- Default places (`wp_add_dashboard_widget`): `dashboard_site_health` (administrators),
  `dashboard_right_now`, `dashboard_activity` in `normal`; `dashboard_quick_press` and
  `dashboard_primary` in `side`.

## What the database shows
No dashboard preferences stored yet for any user. The exact values WordPress writes
(`serialize` checked in the reference's PHP):
- hiding Site Health and Activity: `metaboxhidden_dashboard` =
  `a:2:{i:0;s:21:"dashboard_site_health";i:1;s:18:"dashboard_activity";}`
- nothing hidden / closed: `a:0:{}`
- order: `meta-box-order_dashboard` =
  `a:4:{s:6:"normal";s:60:"dashboard_site_health,dashboard_right_now,dashboard_activity";s:4:"side";s:39:"dashboard_quick_press,dashboard_primary";s:7:"column3";s:0:"";s:7:"column4";s:0:"";}`
(`s:<n>` is the byte length.)

## Anti-patterns
- Saving the whole page's state on every click (all closed and all hidden boxes at once): ours
  changes one box per action and keeps the rest of the stored list as it is, including the
  boxes we don't show (Site Health, Events and News), so the reference keeps its own choices.

## What Vantage already does
- Per-user values from `session.user_id` in script actions; reads are an action too, as chunk
  01 decided (screen-options.md there: an entity `scope` would turn off every project action
  for scoped principals).

## Our design
- **`lib/php_serialize.rhai`** (chunk 01's, php-serialize.md): `php::serialize`,
  `php::unserialize`, `php::maybe_unserialize`. Used for the three values below.
- **`wp::set_user_meta(db, user_id, key, value)`** in `lib/wp.rhai`: `update_user_meta`: patch
  the first row with that user and key, insert when none (`db.usermeta`). If chunk 01's
  `screen_options_save` already has this as a helper, use that one.
- **Action `dashboard_prefs_get`** (`kind: script`, label "Dashboard preferences", no params;
  returns `#{ hidden: string, closed: string, normal: string, side: string, column3: string,
  column4: string, welcome: int }`): reads `session.user_id`'s `metaboxhidden_dashboard`,
  `closedpostboxes_dashboard` (comma lists from the unserialized arrays, `""` when none),
  `meta-box-order_dashboard` (the four column strings, `""` when none: the page then uses the
  default places) and `show_welcome_panel` (welcome-panel.md). The desktop session reads user 1.
  Listed in `api/admin.yaml` `actions:`. The Dashboard calls it on load and after each write
  below (the write actions return the same map, so one round trip).
- **Action `dashboard_box_toggle`** (`kind: script`, label "Show on screen", params
  `box: string`, `hidden: bool`): `box` must be one of `dashboard_right_now`,
  `dashboard_activity`, `dashboard_quick_press` (else `fail("Unknown box.")`); read the user's
  `metaboxhidden_dashboard` list (empty when none), add or remove `box` keeping the others in
  order (new ids appended), write it serialized with `wp::set_user_meta`.
- **Action `dashboard_box_collapse`** (params `box: string`, `closed: bool`): the same on
  `closedpostboxes_dashboard`.
- **Action `dashboard_box_move`** (params `box: string`, `column: string` one of `normal`,
  `side`, `column3`, `column4`, `position: int` 0-based among the ids in that column):
  start from the stored order, or the default when none (`normal`:
  `dashboard_site_health,dashboard_right_now,dashboard_activity` for administrators,
  `dashboard_right_now,dashboard_activity` for others; `side`:
  `dashboard_quick_press,dashboard_primary`; `column3`, `column4`: `""`), remove `box` from
  every column, insert it at `position` in `column` (clamped), write all four keys in the order
  normal, side, column3, column4. Ids we don't show stay where they were. Move up/down and drag
  both end in this action (the page computes column and position: up from the top = end of the
  previous column, down from the bottom = start of the next).
- All four write actions (`kind: script`, `atomic: true`) return the same map as
  `dashboard_prefs_get`, so the page updates from the answer.
- **Page**: the Dashboard calls `dashboard_prefs_get` and places its boxes by the stored order
  (ids it doesn't know skipped; known ones missing from the order go to their default column),
  hides the hidden ones, collapses the closed ones; the Screen Options panel is the shell's
  (01).

## How it is checked
- Scenario `tests/scenarios/10-dashboard.yaml`: `hide` (exact serialized value, unknown ids
  kept), `collapse`, `order` (first write from the default, a move between columns).
- Live: hide Activity in ours, reload `/wp-admin/`: Activity is hidden there too.
