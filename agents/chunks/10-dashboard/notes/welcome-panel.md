# Welcome panel

## What the user sees
At the top of the Dashboard, a wide panel with a **Dismiss** link (top right, "×" icon). In
WordPress: "Welcome to WordPress!", "Learn more about the 7.1.5 version." and three columns
(add a page; for a block theme "Customize your entire site with block themes" → Site Editor;
"Switch up your site's look & feel with Styles" → Styles). Dismiss hides it; Screen Options
has a "Welcome" checkbox that brings it back (and hides it again).

Who sees it: users who may edit theme options (administrators) whose `show_welcome_panel` is
1. The installer gets 1 at install; other users have no value (= hidden) until they tick
"Welcome" in Screen Options.

## What the original's code does
- `wp-admin/index.php`: shown when `current_user_can('edit_theme_options')`;
  `$option = (int) get_user_meta(user, 'show_welcome_panel', true)`; hidden when 0, or when 2
  and the user's email isn't `admin_email` (2 = multisite site owner).
- Dismiss: `index.php?welcome=0` (no JS) or Ajax `update-welcome-panel` with `visible=0`
  (`ajax-actions.php:wp_ajax_update_welcome_panel`: `update_user_meta(..., 0 or 1)`).
- Screen Options checkbox `wp_welcome_panel-hide` (`class-wp-screen.php:render_meta_boxes_preferences`)
  posts `visible=1/0` the same way.
- `wp_welcome_panel()`: the content (WordPress's own copy and artwork).

## What the database shows
`wp_usermeta`: user 1 `show_welcome_panel = 1` (from the install); no row for the other users.
`update_user_meta` writes `'0'`/`'1'` (a string), inserting the row when missing.

## Anti-patterns
- None. (The panel's copy and artwork are WordPress's: we write our own text, see below.)

## What Vantage already does
- Reading and writing the user's own preference through script actions on `session.user_id`.

## Our design
- **`dashboard_prefs_get`** (screen-options.md) returns `welcome`: `show_welcome_panel` as an
  int, 0 when no row; 2 counts as 1 only when the user's email equals the `admin_email`
  option, else 0.
- **Action `welcome_panel_set`** (`kind: script`, `atomic: true`, label "Welcome", params
  `visible: bool`; returns the `dashboard_prefs_get` map): administrators only
  (`edit_theme_options`; until 05 = role administrator, else
  `fail("Sorry, you are not allowed to do that.")`); upsert usermeta
  `(session.user_id, "show_welcome_panel")` = `"1"` / `"0"` with `wp::set_user_meta(db, user,
  key, value)` (screen-options.md).
- **Panel** `WelcomePanel` (web), shown for administrators when `show_welcome_panel = 1`. Our
  own text, same three-column shape, linking to our screens: "Write your first post" →
  `/posts/new`; "Add a page" → `/pages/new`; "Change your site's look" →
  `/appearance/styles` (chunk 11); "Set up your menu" → `/menus` (chunk 09). Header "Welcome
  to <site title>". Dismiss → `welcome_panel_set(false)`.

## How it is checked
- Scenario `tests/scenarios/10-dashboard.yaml`, scenario `welcome` (dismiss writes "0", the
  checkbox writes "1", an editor is refused).
- Display: panel shown for demo, hidden after Dismiss in both apps (same row).
