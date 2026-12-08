# 11 Appearance: questions

## Open
(none: the user asked to proceed without stopping; defaults below)

## Answered (default taken)
- Q1 (Themes screen, 2026-12-08): worth only a single-theme info screen with links to Styles,
  Menus and Site identity; no switching (our site renders TT5 only). → specced
  (themes-screen.md)
- Q2 (Style choices): the 8 full style variations plus Default. TT5's separate colour palettes
  (8) and typography sets (7) are left out for now. → specced; can be added later with the same
  data and action (they merge into the user styles instead of replacing them).
- Q3 (Variation data): generated once from the reference WordPress into a local table, the
  exact strings WordPress stores. TT5's style data is GPL; recorded in NOTICE. → specced
- Q4 (Site icon cropping): no cropping in Vantage; a square image is required, with a clear
  message. → specced
- Q5 (Where title/tagline/icon live): on our Site identity screen and on Settings > General
  (06); one action, two screens. → specced
- Q6 (Widgets): left out (chunks.md Q3 answer). → won't

## Notes for other chunks (not questions)
- 03: the media picker (images only) is used for logo and icon; image URLs via 03's media routes.
- 06: General uses `site_identity_save` (or `wp::esc_html` / `wp::set_option`) for title,
  tagline and icon; `admin_site` gets `blogdescription`, `site_logo`, `site_icon`, `stylesheet`.
- 07: the public site applies the active variation and shows the identity (contracts in
  style-variations.md and site-identity.md).
- 08: `styles_apply` calls `wp::save_revision`.

## Implementer decisions (2026-12-08)
- I1 Fixture `11-appearance.json`: `admin_identity` 1 and 2 added, dates as text, and the square
  image's metadata fixed (`s:19:"2026/12/square.png"` is 18 bytes, so it didn't unserialize).
  Scenario `create-styles-post`: `delete_raw` exists only in `db:` callbacks; the `before:` now
  uses `table("term_relationship").delete("6:2")` and `table("post").delete(6)`.
- I2 Generator `tests/tt5-style-variations.php` (run once in the reference container) writes
  `tests/tt5-style-variations.sql` (9 rows, loaded by `ingress.sh` into `style_variation` in
  data/local.sqlite; table in `tests/schema.sql`) and, with `php -- ts`,
  `web/site/src/styles/variations.ts`. The content is the REST variations route's data encoded
  as the global-styles controller stores it. It is not byte-identical to what the analyst saw the
  Site Editor save for Evening (2,452 bytes with `elements.button` after `color`); the REST data
  is 2,675 bytes and keeps `blocks.core/button.variations`. The Site Editor compares the user
  styles with the same REST data to mark the selected style, so this form should show the style
  as selected there; not checked in the Site Editor.
- I3 Shared helpers: `wp::find_global_styles_post`, `wp::ensure_global_styles_post`,
  `wp::theme_term_tt`, `wp::urlencode` (lib/wp.rhai). Options go through chunk 06's
  `wp_options` module (`wo::set` inserts with autoload `auto`, `wo::esc_html`, `wo::delete`)
  instead of a second `wp::set_option` (01's inserts with autoload `on`).
- I4 `site_identity_save` checks logo and icon before writing anything; an omitted title or
  tagline is left unchanged. The web form also refuses a non-square icon before saving.
- I5 Active style (admin): deep compare of `styles` and `settings` with each variation, key order
  ignored, `[]` = `{}` (pages/appearance/theme.ts). The admin's previews use the font names
  without loading the fonts (system fallback).
- I6 Public site (web/site/src/lib/look.ts): reads `global_styles` (query table
  `site_global_styles`) and applies the stored palette, body and heading font families and
  text/background colours as CSS variables, which covers the eight styles and Site Editor
  customisations alike. Fonts of every style are bundled from @fontsource (loaded only when used).
  The Site Icon goes into the head (`<link rel="icon">` 32/192, apple-touch-icon 180).
- I7 Admin screens: /appearance/themes, /appearance/styles, /appearance/identity
  (pages/appearance/AppearanceScreens.tsx, components/Appearance.tsx), Appearance submenu Themes,
  Styles, Menus, Site identity; `/gallery` sections menu-structure, menu-add-items, styles,
  theme-card, identity-fields.
- I8 Live check: Midnight applied from /appearance/styles → post 6 content 10,649 bytes, revision
  91; the reference front page served base `#4433A6` and Fira Sans, our site body
  `rgb(68,51,166)` / Fira Sans / Literata headings, and the card showed "Active". Reset to Default →
  `{"styles":[],"settings":[],"isGlobalStylesUserThemeJSON":true,"version":3}`, revision 92, the
  reference back to `#FFFFFF`. Site identity was opened, not saved.

## Test records added by the implementer (in the shared database)
- [ ] post 6 "Custom Styles": content is now the reset form
  `{"styles":[],"settings":[],"isGlobalStylesUserThemeJSON":true,"version":3}` (was
  `{"version": 3, "isGlobalStylesUserThemeJSON": true }`, same meaning); revisions 91 (Midnight)
  and 92 (reset)

## Test records (in the original)
All through WordPress functions in the `wordpress` container, 2026-12-08, put back:
- [x] `wp_global_styles` post 6: Evening applied via REST, then reset, then the original
  content restored; revisions 79, 80, 81 deleted. Its `post_modified` is now 2026-12-08 02:57:40.
- [x] option `site_logo` = 40 added, then removed (row gone, as before)
- [x] option `site_icon` = 40, then removed; put back to `0` (row re-created: id 180, autoload
  `auto` instead of `on`)
