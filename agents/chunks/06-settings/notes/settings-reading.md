# Reading Settings

## What the user sees
`/wp-admin/options-reading.php`, "Reading Settings":

| label | option | control, default | on save |
|---|---|---|---|
| Your homepage displays | `show_on_front` | radios "Your latest posts" `posts` / "A static page (select below)" `page`; `posts`. Without any page the radios are replaced by a hidden `posts` | anything but `page` -> `posts` |
| Homepage: | `page_on_front` | page select "— Select —" `0` + published pages, hierarchical; 0 | `absint` |
| Posts page: | `page_for_posts` | same; 0 | `absint` |
| Number of recent posts shown on archive pages (Blog pages show at most) | `posts_per_page` | number, step 1, min 1; 10 | `(int)`, 0 or empty -> 1, below -1 -> absolute value |
| Number of recent items shown in syndication feeds | `posts_per_rss` | number, min 1; 10 | same |
| For each post in a feed, include | `rss_use_excerpt` | radios Full text `0` / Excerpt `1`; 0 | stored as given |
| Search engine visibility | `blog_public` | checkbox "Discourage search engines from indexing this site" (value `0`), "It is up to search engines to honor this request."; `1` | ticked -> `0`; unticked (null) -> `1` |

Warnings shown on the screen: "Warning: these pages should not be the same!" (static front page
with the same page in both selects), "Warning: these pages should not be the same as your
Privacy Policy page!" (either equals `wp_page_for_privacy_policy`).

## What the original's code does
- `wp-admin/options-reading.php`; allow-list `reading`: posts_per_page, posts_per_rss,
  rss_use_excerpt, show_on_front, page_on_front, page_for_posts, blog_public (+ blog_charset
  when the charset isn't UTF-8).
- While drawing the screen (options-reading.php:72-83): no pages -> `show_on_front` forced to
  `posts`; `page` with both pages 0 -> `show_on_front` written back to `posts`.
- `update_option_page_on_front` -> `update_home_siteurl` -> `flush_rewrite_rules()`.
- Readers: the front page and posts page are used by the public site (chunk 07) and the Pages
  list labels (chunk 02: "Front Page", "Posts Page"); deleting either page needs
  `manage_options` (`map_meta_cap`, chunk 05). `blog_public = 0` makes WordPress send
  `noindex` (`wp_robots_no_robots`) and stop pinging.
- The page selects list published pages (`wp_dropdown_pages`, default status `publish`).

## What the database shows
Read only. Current: `show_on_front` posts, `page_on_front` 0, `page_for_posts` 0,
`posts_per_page` 10, `posts_per_rss` 10, `rss_use_excerpt` 0, `blog_public` 1. Pages
available: About 34 (children History 36, Our team 35), Contact 37, Sample Page 2.

## Anti-patterns
- Writing `show_on_front` while showing the screen: ours applies the same rule on save
  (`page` with neither page chosen saves `posts`) and the screen shows what is stored.

## What Vantage already does
- Form, radios, selects over the `pages` entity of chunk 02: nothing to build.

## Our design
- `admin_settings` / `admin_site` columns: `show_on_front`, `page_on_front`, `page_for_posts`,
  `posts_per_page`, `posts_per_rss`, `rss_use_excerpt`, `blog_public`.
- **Action `settings_reading_save`**, params `show_on_front`, `page_on_front` (int),
  `page_for_posts` (int), `posts_per_page` (int), `posts_per_rss` (int), `rss_use_excerpt`
  (int), `discourage_search` (bool). Body: common check; `show_on_front` not `page` -> `posts`;
  a chosen page must be a `page` row with status `publish`, else "Invalid page."; when
  `show_on_front = page` and both pages are 0 -> store `posts`; counts by the posts_per_page
  rule; `blog_public` = `0` when `discourage_search`, else `1`; write in WordPress's order;
  when `page_on_front` changed: `wp_options::clear_rewrite_rules`. Same page in both selects is
  allowed (WordPress only warns). Returns `#{ saved, same_pages, privacy_clash }` for the two
  warnings.
- **Web screen `/settings/reading`**: as WordPress; the radios hidden when there are no
  published pages; the two warnings under the selects, from the stored values; the static
  page selects disabled until "A static page" is chosen (WordPress greys them).
- **Public site (chunk 07)** reads `show_on_front`, `page_on_front`, `page_for_posts`,
  `posts_per_page` from `admin_site`/its own site table and sets
  `<meta name="robots" content="noindex, nofollow">` when `blog_public` is `0`.

## How it is checked
Scenario `tests/scenarios/settings.yaml`, scenario `reading` (static front page About, posts
page Contact, counts clamped, search engines discouraged, rewrite rules cleared) with what-ifs
`page-without-pages` (`page` with both 0 saves `posts`), `draft-page-refused`.
