# Appearance > Themes (a single-theme screen)

## What the user sees
WordPress `/wp-admin/themes.php`: "Themes (3)" with Add Theme and a search box, a grid of
theme screenshots: the active one first ("Active: Twenty Twenty-Five", button "Customize" →
Site Editor), the others with Activate / Live Preview; clicking a theme opens a details overlay
(screenshot, version, author, description, tags, Delete).

Ours, `/appearance/themes` (Appearance > Themes): one card, because our public site renders
only Twenty Twenty-Five:
- the theme's preview: a rendered swatch of the active style variation (colours and the
  heading font from `style_variations`), not the theme's screenshot file;
- "Active: Twenty Twenty-Five", "Version 1.5", "By the WordPress team", the description in our
  own words ("A simple, adaptable theme for blogs, portfolios and magazines, with eight colour
  and font styles.");
- buttons **Styles** (`/appearance/styles`), **Menus** (`/menus`), **Site identity**
  (`/appearance/identity`).
- A note: "Your site's design is built in. Other themes installed in WordPress are not used by
  this site."

## What the original's code does
- `wp-admin/themes.php`, `includes/theme.php:wp_prepare_themes_for_js`: themes from
  `wp-content/themes/*/style.css` headers; active = option `stylesheet` (and `template`).
  Activate → `switch_theme()` (writes `template`, `stylesheet`, `current_theme`,
  `theme_switched`, theme mods). The reference has three themes installed (twentytwentythree,
  -four, -five); active `twentytwentyfive`.

## What the database shows
Options `stylesheet` = `template` = `twentytwentyfive`; no `current_theme` row. Read only.

## Anti-patterns
- None carried over (no switching: the public site is our code).

## What Vantage already does
- Reading options through `admin_site`; nothing to build.

## Our design
- No table, no action. `admin_site` gets `stylesheet` (01/06's query table). The screen shows
  the card above when `stylesheet = twentytwentyfive`; for any other value: "WordPress is set
  to the theme “<stylesheet>”. This site always shows Twenty Twenty-Five." (no write).
- Theme facts (name, version 1.5, author) are constants in the web app
  (`web/admin/src/pages/appearance/theme.ts`), checked against `style.css` of the reference
  when the theme is updated.
- Admin menu: Appearance → Themes, Styles, Menus (09), Site identity, in that order, in
  `Shell.tsx`.

## How it is checked
Display only: the card shows; the buttons open the three screens.
