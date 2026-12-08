# Style variations (Appearance > Styles)

## What the user sees
WordPress: Appearance > Editor > Styles > "Browse styles" shows Default plus TT5's 8 full
style variations (Evening, Noon, Dusk, Afternoon, Twilight, Morning, Sunrise, Midnight) as
small previews ("Aa" in the heading font with colour dots); clicking one changes the whole site
preview, **Save** stores it. The Site Editor also offers colour palettes and typography sets
separately (left out here, see questions).

Ours, `/appearance/styles` (Appearance > Styles):
- Heading "Styles", a line "Choose a look for your site. It changes colours and fonts on every
  page." and a grid of 9 cards: **Default** and the 8 variations, each with a preview (an "Aa"
  in the heading font on the base colour, four colour swatches base/contrast/accent-1/accent-2,
  and the heading and body font names) and its title. The active card has a blue border and the
  badge "Active".
- Clicking a card shows **Apply** (primary) on it; Apply saves at once, notice "Styles saved."
- When the stored styles match no card (someone changed colours or fonts in WordPress's Site
  Editor), a notice at the top: "Your site has custom styles made in the Site Editor. Choosing
  a style here replaces them." and Apply asks first: "Replace the custom styles with
  “Evening”?" (Cancel / Replace).

## What the original's code does
- The user's styles for the active theme live in **one `wp_global_styles` post** linked to the
  `wp_theme` term named after the stylesheet (`twentytwentyfive`):
  `class-wp-theme-json-resolver.php:get_user_data_from_wp_global_styles` (newest published post
  of that type in that term). Created on demand with title "Custom Styles", `post_name
  wp-global-styles-<urlencoded stylesheet>`, content
  `{"version": 3, "isGlobalStylesUserThemeJSON": true }`, `publish`, `tax_input wp_theme`.
- Variations: `get_style_variations()` reads `styles/*.json` of the theme; the REST route
  `GET /wp/v2/global-styles/themes/twentytwentyfive/variations` returns them normalised (the
  full ones first, then `styles/colors/*`, then `styles/typography/*`: 23 entries).
- Applying: the Site Editor sets the user config to the variation's `settings` and `styles`
  (`editor.js:Variation.selectVariation` → `setUserConfig(variation)`; `useGlobalStylesUserConfig`
  keeps only `styles`, `settings`, `_links`) and saves through
  `class-wp-rest-global-styles-controller.php:prepare_item_for_database`:
  `post_content = wp_json_encode({styles, settings, isGlobalStylesUserThemeJSON: true,
  version: 3}, JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP)` (keys in that order);
  `post_title` unchanged ("Custom Styles"). `wp_update_post` → `post_modified` and a revision
  (`wp_global_styles` supports revisions).
- Reset to default: `styles` and `settings` empty → stored as
  `{"styles":[],"settings":[],"isGlobalStylesUserThemeJSON":true,"version":3}`.

## What the database shows
Post 6 "Custom Styles", `post_name wp-global-styles-twentytwentyfive`, content
`{"version": 3, "isGlobalStylesUserThemeJSON": true }`, linked to term 2 `twentytwentyfive`
(`wp_theme`, count 1). Applying Evening through the REST route (as the Site Editor does) wrote a
2,452-byte content starting
`{"styles":{"color":{"text":"var(--wp--preset--color--accent-4)"},"elements":{"button":…`
and ending `…"settings":{"color":{"palette":{"theme":[{"color":"#1B1B1B","name":"Base","slug":"base"},…]}}},"isGlobalStylesUserThemeJSON":true,"version":3}`,
plus revision `6-revision-v1`. The stored form is the REST-normalised one, **not** the theme
file: `var:preset|color|x` became `var(--wp--preset--color--x)`, the palette list became
`palette.theme`, `styles.variations` were expanded into `blocks/core/group|column|columns`.
Writing the file's raw JSON instead would turn the palette into custom colours in WordPress
and the Site Editor would not show Evening as selected. Reset wrote
`{"styles":[],"settings":[],"isGlobalStylesUserThemeJSON":true,"version":3}` (+ a revision).
Everything was put back (content restored, the three revisions deleted).

## Anti-patterns
- None carried over. (WordPress stores the whole variation copy in the user's post rather than
  a reference to it; we must do the same so WordPress reads it.)

## What Vantage already does
- Entities over the post and over a local table; actions with `atomic: true`; nothing else.

## Our design
- **The variation data, generated once from the reference** (build time, not run time):
  `tests/tt5-style-variations.php`, run in the `wordpress` container like `tests/wp-seed.php`,
  calls the REST variations route as user 1, takes the 8 entries whose title matches a
  top-level `styles/*.json` file (in file order 01…08), and for each writes one SQL insert into
  `tests/tt5-style-variations.sql`: `slug` (file name without number: `evening` …), `title`,
  `sort` (1–8), `content` = the exact string WordPress would store
  (`wp_json_encode(['styles' => $v['styles'], 'settings' => $v['settings'],
  'isGlobalStylesUserThemeJSON' => true, 'version' => 3], JSON_UNESCAPED_SLASHES | JSON_HEX_TAG |
  JSON_HEX_AMP)`), and preview fields resolved from the merged theme data: `colors` (hex of
  base, contrast, accent-1 … accent-6, comma-separated), `heading_font`, `body_font` (font
  family names). Plus a row `default` (sort 0, title "Default", content
  `{"styles":[],"settings":[],"isGlobalStylesUserThemeJSON":true,"version":3}`, previews from
  `theme.json`). `ingress.sh` loads it into the local SQLite datasource (`local`) table
  `style_variation` (`tests/schema.sql`). The theme's data is GPL (TT5); recorded in `NOTICE`.
- **Table `style_variation`** (`table/style_variation.yaml`, datasource `local`, id `slug`
  string): `slug`, `title`, `sort`, `colors`, `heading_font`, `body_font`, `content`. API
  entity `style_variations` (deny writes; all columns; default sort `sort`).
- **Query table `admin_global_styles`** (read only, datasource `wp`, one row): the newest
  `publish` `wp_global_styles` post related to the `wp_theme` term whose name equals the
  `stylesheet` option: `ID`, `post_content`, `post_modified`. API entity `global_styles`.
- **Active card (web)**: parse `post_content`; when its `styles` and `settings` are absent or
  empty → Default; else deep-compare `{styles, settings}` (key order ignored) with each
  variation's parsed content → that card; none → the "custom styles" notice and no card active.
- **Action `styles_apply`** (`action/styles_apply.yaml`, `kind: script`, `atomic: true`, label
  "Apply", params `slug: string`; returns `#{ id: int }`):
  - administrators only (`edit_theme_options`; until 05 = role administrator; else
    `fail("Sorry, you are not allowed to do that.")`);
  - the variation must exist (`table("style_variation").get(slug)`), else
    `fail("Unknown style.")`;
  - find the user styles post (as the query table: type `wp_global_styles`, `publish`, in the
    `wp_theme` term named by the `stylesheet` option, newest `post_date`); when none, create it:
    `wp::ensure_global_styles_post(db, stylesheet, user_id)` (below);
  - patch `post_content` = the variation's `content` (verbatim), `post_modified(_gmt)` now;
  - `wp::save_revision(db, id, session.user_id)` (chunk 08).
- **`wp::ensure_global_styles_post(db, stylesheet, user_id)`**: the `wp_theme` term: find
  `term` by name `stylesheet` joined to `term_taxonomy.taxonomy = 'wp_theme'`; create when
  missing (`term`: name and slug = stylesheet, `term_group 0`; `term_taxonomy`: taxonomy
  `wp_theme`, description '', parent 0, count 0). Insert the post: `post_type
  wp_global_styles`, `post_status publish`, `post_title "Custom Styles"`, `post_name
  "wp-global-styles-" + urlencode(stylesheet)`, `post_content
  "{\"version\": 3, \"isGlobalStylesUserThemeJSON\": true }"`, `post_author user_id`, dates
  now, `comment_status closed`, `ping_status closed`, guid `<home>/?p=<ID>`; a
  `term_relationship` (object_id, term_taxonomy_id, term_order 0); the `wp_theme` term's
  `count` = the number of its relationships (patched directly: chunk 01's
  `wp::recount_terms` counts only `post` rows).
- **Contract for chunk 07** (public site): read `global_styles.post_content` through the `site`
  API (a `site_global_styles` query table, `post_content` only), find the matching variation
  slug the same way and apply that variation's CSS custom properties
  (`--wp--preset--color--*`, font families) from a static map generated from the same file
  (`web/site/src/styles/variations.ts`); "custom" falls back to the closest: use the stored
  palette (`settings.color.palette.theme`) and font families when present, else Default.

## How it is checked
- Scenario `tests/scenarios/11-appearance.yaml`: `apply` (content verbatim, revision, reset to
  Default), `create-styles-post` (post, term, relationship, count), refusals.
- Live: apply Midnight in ours, open `http://localhost:8080/`: the reference site is dark;
  open its Site Editor > Styles: Midnight is selected.
