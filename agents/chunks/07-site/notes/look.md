# The look (Twenty Twenty-Five, in our words), header, footer, navigation

Studied from refs/wordpress/wp-content/themes/twentytwentyfive (theme.json, templates/,
parts/, patterns/) and the rendered pages at http://localhost:8080. Described, not copied: the
site's CSS is written anew; values below are design tokens, not the theme's stylesheet.

## What the user sees
- A white page, near-black text, lots of air. One centred reading column about 645 px wide;
  "wide" elements (header bar, pagination, post navigation, "More posts") up to about
  1340 px. Side padding grows with the window (about 30 px on phones to 50 px on desktops).
- Type: one geometric sans-serif (Manrope, free under the OFL, served from our bundle, no
  Google request) in a light weight (300) for body text, about 18–22 px with a 1.4 line height;
  headings in regular weight (400) with tight leading (1.125) and slightly negative letter
  spacing; sizes step from small 14 px, medium 16–18 px, large 18–22 px, x-large 28–32 px,
  xx-large 34–48 px (fluid between the two). A monospace (Fira Code, OFL) for code.
- Colour tokens: base white `#FFFFFF`, contrast `#111111`, accent yellow `#FFEE58`, accent pink
  `#F6CFF4`, accent violet `#503AA8`, accent grey `#686868` (dates, meta), off-white `#FBFAF3`,
  hairlines at 20 % of the text colour.
- Links take the text colour and are underlined; the underline goes away on hover.
- Buttons: solid black with white text, about 16 px text, 16 px × 36 px padding, square
  corners; hover slightly transparent; focus ring in grey, 2 px offset.
- Vertical rhythm: sections separated by large gaps (about 30–70 px, fluid); within content
  a 1.2 em gap between blocks.

### Header (every page)
One row inside the wide width, 20 px above and below: the **site title** (link to home, no
heading tag on inner pages) on the left; the **navigation** on the right, items in a row
with small gaps. Under about 600 px the navigation collapses into an "Open menu" button that
opens a full-screen white overlay with the items stacked and a "Close menu" button. The
tagline is not in the header (it is in the footer).

### Navigation source
1. The newest published `wp_navigation` post (`navigation` entity). Its content is block
   markup: `wp:navigation-link` (label, url, kind, id), `wp:navigation-submenu` (nested
   links), `wp:page-list` (all published pages), `wp:home-link`. Parse it in the SPA
   (a small parser for those four comment-delimited blocks and their JSON attributes; other
   blocks ignored). Today the install's navigation post holds only `<!-- wp:page-list /-->`.
2. No `wp_navigation` post: the page list (WordPress's fallback, block_core_navigation).
- The page list: published pages ordered by `menu_order` then title, children as a
  submenu under their parent (a hover/focus dropdown on desktop, indented in the overlay).
- Links with `kind: post-type` and an `id` follow the page's or post's current URL (routing.md),
  not the stored `url`, so a renamed page keeps working, as WordPress does.
- The current page's item is marked (`aria-current="page"`).

### Footer (every page)
Generous top padding; the site title (as a level-2 heading, a link home) and the tagline
under it on the left; on the right the same navigation as the header, as a vertical list.
A bottom line in small text: "© <year> <site title>". (The theme's footer has two columns of
placeholder links pointing at `#` and a credit line naming WordPress: anti-pattern / branding,
left out.)

### Shared pieces
- Post date: `date_format` option rendered with a port of PHP `date()` letters (`F j, Y` →
  "December 8, 2026"), in site time; grey, small.
- Pagination (lists): "Previous Page" with a left arrow, page numbers (current one plain, others
  links, `…` gaps as `paginate_links` with `mid_size` 2 and `end_size` 1), "Next Page" with a
  right arrow; spread across the wide width.
- Avatars: a 50 px circle with the initials of the comment author on a colour picked from the
  accent tokens by a hash of the name (chunks.md: initials, no Gravatar). Hidden when
  `show_avatars` is 0.
- Skip link "Skip to content" as the first focusable element.
- Page `<title>`: "<page title> – <site title>"; home: "<site title> – <tagline>" (tagline
  left out when empty), as WordPress's `wp_get_document_title`.

## Anti-patterns
- Placeholder footer links (`#`) and the theme credit: left out.
- Web fonts fetched from a third party: bundled instead.

## What Vantage already does
- `web/site/` is a Vite React app served by the `site` API (vantage-web); deep links fall back
  to `index.html`, so every permalink loads the SPA.

## Our design
- `web/site/src/styles/tokens.css` (the tokens above as CSS variables), `site.css`; components
  `SiteHeader`, `SiteNav` (`navigation` + `pages` entities, `parseNavigation(markup)` in
  `src/lib/blocks.ts`), `SiteFooter`, `Pagination`, `PostDate` (`formatDate(fmt, date)` in
  `src/lib/date.ts`), `Avatar`.
- No UI library (the brief: "basic and readable"); plain CSS.
- Light only (the theme has no dark style; its style variations are chunk 11).

## How it is checked
Side by side with the original at the same window sizes (1280 and 390 wide): home, single,
archive, 404. `parseNavigation` and `formatDate` unit tests (`web_run npm test`).
