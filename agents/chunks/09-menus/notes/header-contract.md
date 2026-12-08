# How the public site's header reads the menu (contract for chunk 07)

## What the user sees
On every public page, TT5's header: the site title on the left, the menu on the right (on
small screens behind a menu button: "Open menu" / "Close menu"). Submenus open on hover and
click. The current page's link is marked (`aria-current="page"`, `current-menu-item`).

## What the original's code does
- `twentytwentyfive/parts/header.html` → `patterns/header.php`: `<!-- wp:site-title {"level":0} /-->`
  and `<!-- wp:navigation {"overlayBackgroundColor":"base","overlayTextColor":"contrast",
  "layout":{"type":"flex","justifyContent":"right","flexWrap":"wrap"}} /-->` (no `ref`).
- No `ref` → `block_core_navigation_get_fallback_blocks`: the newest published
  `wp_navigation` (by `post_date`); its blocks with empty ones filtered out; if nothing is left,
  or there is no such post, a Page List. (A `wp_template_part` post for `header`, written by
  the Site Editor, would override the theme's file; none exists and we never write one.)
- Per item: navigation-link and navigation-submenu as in navigation-markup.md ("Rendering");
  page-list = all published pages by `menu_order, post_title`, children as submenus;
  `home-link` = the home URL with its label; other blocks (search, social links, buttons,
  spacer, site logo, log in/out) render their own markup.

## What the database shows
Read only: `wp_posts` `wp_navigation` (post 7 today: `<!-- wp:page-list /-->`), the pages.

## Anti-patterns
- Stale stored URLs: ours resolves `id` + `kind` to the current link (below).

## What Vantage already does
- A read-only entity for anonymous sessions in the `site` API; nothing to build.

## Our design (for chunk 07's implementer)
- **Query table `site_navigation`** (`table/site_navigation.yaml`, read only, one row): the
  newest `publish` `wp_navigation` (`post_date` DESC, `ID` DESC): `ID`, `post_content`. Served
  by the `site` API as entity `navigation` (anonymous; columns `post_content` only).
- The site parses `post_content` with the same parser as the admin (`blocks.ts`, shared code
  or a copy in `web/site`), drops empty blocks, falls back to the page list when nothing is
  left or no row exists.
- Rendering rules: link `href` = the current permalink of `id` for `kind` post-type/taxonomy
  (the site's own link builder), else the stored `url`; hidden when the target is not
  published or missing (the site reads targets' status through its `posts`/`pages` entities,
  which only serve published rows: a missing target = hidden); label rendered as HTML text
  limited to inline tags (as `wp_kses_post` would allow: `strong`, `em`, `span`, `br`);
  `target="_blank"` when `opensInNewTab`; `rel`, `title` attributes when present;
  `description` under the label when present. Unknown blocks: `home-link` (label, home URL)
  and `search` (a search box going to the search results) are rendered; others are skipped.
- No writes.

## How it is checked
Display: the same menu side by side on `http://localhost:8080/` and our site; links to a draft
page hidden on both.
